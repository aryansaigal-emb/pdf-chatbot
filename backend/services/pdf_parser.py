from dataclasses import dataclass
from pathlib import Path
import re

import fitz
import tiktoken


@dataclass
class TextChunk:
    text: str
    page_number: int
    chunk_index: int
    text_preview: str
    display_page_number: int | None = None


def _encoding():
    try:
        return tiktoken.get_encoding("cl100k_base")
    except Exception:
        return None


def _clean_text(text: str) -> str:
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    lines = [line for line in lines if line]
    return "\n".join(lines).strip()


def _text_from_blocks(page: fitz.Page) -> str:
    blocks = page.get_text("blocks", sort=True)
    lines: list[str] = []
    for block in blocks:
        if len(block) < 5:
            continue
        text = str(block[4]).strip()
        if text:
            lines.append(text)
    return _clean_text("\n".join(lines))


def _text_from_words(page: fitz.Page) -> str:
    words = page.get_text("words", sort=True)
    if not words:
        return ""

    rows: list[list[tuple[float, str]]] = []
    for word in words:
        x0, y0, _x1, _y1, value = word[:5]
        for row in rows:
            if abs(row[0][0] - y0) <= 3:
                row.append((x0, str(value)))
                break
        else:
            rows.append([(y0, str(value))])

    rendered_lines: list[str] = []
    for row in rows:
        row_words = sorted(row, key=lambda item: item[0])
        rendered_lines.append(" ".join(value for _x0, value in row_words))
    return _clean_text("\n".join(rendered_lines))


def _extract_page_text(page: fitz.Page) -> str:
    candidates = [
        page.get_text("text", sort=True),
        _text_from_blocks(page),
        _text_from_words(page),
    ]
    cleaned = [_clean_text(candidate) for candidate in candidates if _clean_text(candidate)]
    if not cleaned:
        return ""

    # Formula and table pages are often represented differently by each PyMuPDF
    # extractor. Keep the richest variant plus unique supplemental lines.
    primary = max(cleaned, key=len)
    seen = {line.strip() for line in primary.splitlines() if line.strip()}
    supplemental: list[str] = []
    for candidate in cleaned:
        for line in candidate.splitlines():
            normalized = line.strip()
            if normalized and normalized not in seen:
                seen.add(normalized)
                supplemental.append(normalized)
    if supplemental:
        primary = f"{primary}\n\nAdditional extracted layout text:\n" + "\n".join(supplemental)
    return primary


def _display_page_number(page_text: str) -> int | None:
    match = re.search(r"\bPage\s+(\d+)\s+of\s+\d+\b", page_text, re.IGNORECASE)
    if match:
        return int(match.group(1))
    return None


def _chunk_page_text(text: str, chunk_tokens: int = 650, overlap: int = 120) -> list[str]:
    encoder = _encoding()
    if not encoder:
        words = text.split()
        step = max(chunk_tokens - overlap, 1)
        return [" ".join(words[i : i + chunk_tokens]) for i in range(0, len(words), step)]

    tokens = encoder.encode(text)
    if not tokens:
        return []

    step = max(chunk_tokens - overlap, 1)
    chunks: list[str] = []
    for start in range(0, len(tokens), step):
        token_slice = tokens[start : start + chunk_tokens]
        chunks.append(encoder.decode(token_slice).strip())
    return [chunk for chunk in chunks if chunk]


def parse_pdf_path(pdf_path: Path) -> list[TextChunk]:
    chunks: list[TextChunk] = []
    chunk_index = 0
    doc = fitz.open(pdf_path)
    for page_idx, page in enumerate(doc, start=1):
        page_text = _extract_page_text(page)
        if not page_text:
            continue
        display_page_number = _display_page_number(page_text)
        for chunk_text in _chunk_page_text(page_text):
            chunks.append(
                TextChunk(
                    text=chunk_text,
                    page_number=page_idx,
                    chunk_index=chunk_index,
                    text_preview=chunk_text[:200],
                    display_page_number=display_page_number,
                )
            )
            chunk_index += 1
    doc.close()
    return chunks
