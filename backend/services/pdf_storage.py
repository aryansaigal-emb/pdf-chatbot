from io import BytesIO
from pathlib import Path
import re

import fitz
from fastapi import UploadFile

from models.schemas import CATEGORIES

UPLOAD_ROOT = Path(__file__).resolve().parent.parent / "uploaded_pdfs"


def safe_pdf_name(filename: str) -> str:
    stem = Path(filename).stem
    cleaned = re.sub(r"[^A-Za-z0-9._ -]+", "_", stem).strip(" .")
    return f"{cleaned or 'document'}.pdf"


async def save_uploaded_pdf(file: UploadFile, category: str) -> tuple[str, Path]:
    if category not in CATEGORIES:
        raise ValueError(f"Unsupported category: {category}")
    pdf_name = safe_pdf_name(file.filename or "document.pdf")
    category_dir = UPLOAD_ROOT / category
    category_dir.mkdir(parents=True, exist_ok=True)
    pdf_path = category_dir / pdf_name
    pdf_path.write_bytes(await file.read())
    return pdf_name, pdf_path


def pdf_path_for(category: str, pdf_name: str) -> Path | None:
    if category not in CATEGORIES:
        return None
    candidate = UPLOAD_ROOT / category / safe_pdf_name(pdf_name)
    if not candidate.exists():
        category_dir = UPLOAD_ROOT / category
        normalized = re.sub(r"\s+", " ", safe_pdf_name(pdf_name)).casefold()
        for file_path in category_dir.glob("*.pdf"):
            if re.sub(r"\s+", " ", file_path.name).casefold() == normalized:
                return file_path
        return None
    return candidate


def delete_stored_pdf(category: str, pdf_name: str) -> bool:
    pdf_path = pdf_path_for(category, pdf_name)
    if not pdf_path:
        return False
    pdf_path.unlink(missing_ok=True)
    return True


def _search_candidates(text: str) -> list[str]:
    compact = " ".join(text.split())
    candidates = [compact[:180], compact[:120], compact[:80]]
    sentences = re.split(r"(?<=[.!?:;])\s+", compact)
    candidates.extend(sentence for sentence in sentences if len(sentence) >= 24)
    words = compact.split()
    if len(words) >= 8:
        candidates.append(" ".join(words[:10]))
        candidates.append(" ".join(words[:6]))
    seen: set[str] = set()
    return [item for item in candidates if item and not (item in seen or seen.add(item))]


def render_highlighted_page(category: str, pdf_name: str, page_number: int, highlight_text: str) -> bytes:
    pdf_path = pdf_path_for(category, pdf_name)
    if not pdf_path:
        raise FileNotFoundError("PDF file is not stored on the backend")

    doc = fitz.open(pdf_path)
    try:
        page = doc.load_page(max(page_number - 1, 0))
        matches = []
        for candidate in _search_candidates(highlight_text):
            matches = page.search_for(candidate)
            if matches:
                break
        for rect in matches[:12]:
            annot = page.add_highlight_annot(rect)
            annot.set_colors(stroke=(1, 0.85, 0.1))
            annot.update(opacity=0.45)
        pixmap = page.get_pixmap(matrix=fitz.Matrix(1.7, 1.7), alpha=False)
        return pixmap.tobytes("png")
    finally:
        doc.close()


def render_highlighted_pdf(category: str, pdf_name: str, page_number: int, highlight_text: str, display_page_number: int | None = None) -> bytes:
    pdf_path = pdf_path_for(category, pdf_name)
    if not pdf_path:
        raise FileNotFoundError("PDF file is not stored on the backend")

    doc = fitz.open(pdf_path)
    try:
        page = doc.load_page(max(page_number - 1, 0))
        matches = []
        for candidate in _search_candidates(highlight_text):
            matches = page.search_for(candidate)
            if matches:
                break
        for rect in matches[:12]:
            annot = page.add_highlight_annot(rect)
            annot.set_colors(stroke=(1, 0.85, 0.1))
            annot.update(opacity=0.45)

        label_page = display_page_number or page_number
        label = f"Citation: {pdf_name}, Page {label_page}"
        if label_page != page_number:
            label += f" (PDF page {page_number})"
        label_rect = fitz.Rect(36, 18, min(page.rect.width - 36, 430), 42)
        note = page.add_freetext_annot(
            label_rect,
            label,
            fontsize=9,
            fontname="helv",
            text_color=(0.05, 0.08, 0.16),
            fill_color=(1, 0.92, 0.35),
        )
        note.set_border(width=0.4)
        note.update(opacity=0.85)

        output = BytesIO()
        doc.save(output, garbage=4, deflate=True)
        return output.getvalue()
    finally:
        doc.close()
