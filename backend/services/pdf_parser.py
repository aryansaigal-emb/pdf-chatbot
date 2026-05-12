from dataclasses import dataclass
from pathlib import Path

import fitz
import tiktoken


@dataclass
class TextChunk:
    text: str
    page_number: int
    chunk_index: int
    text_preview: str


def _encoding():
    try:
        return tiktoken.get_encoding("cl100k_base")
    except Exception:
        return None


def _chunk_page_text(text: str, chunk_tokens: int = 500, overlap: int = 50) -> list[str]:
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
        page_text = page.get_text("text").strip()
        if not page_text:
            continue
        for chunk_text in _chunk_page_text(page_text):
            chunks.append(
                TextChunk(
                    text=chunk_text,
                    page_number=page_idx,
                    chunk_index=chunk_index,
                    text_preview=chunk_text[:200],
                )
            )
            chunk_index += 1
    doc.close()
    return chunks
