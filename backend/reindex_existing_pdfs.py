import asyncio
from pathlib import Path

from services.embeddings import embed_texts
from services.pdf_parser import parse_pdf_path
from services.vector_store import add_chunks, delete_pdf


async def main() -> None:
    base = Path("uploaded_pdfs")
    pdf_paths = sorted(base.rglob("*.pdf"))
    if not pdf_paths:
        print("No uploaded PDFs found.")
        return

    for pdf_path in pdf_paths:
        category = pdf_path.parent.name
        chunks = parse_pdf_path(pdf_path)
        print(f"{category}/{pdf_path.name}: {len(chunks)} chunks")
        if not chunks:
            continue

        embeddings: list[list[float]] = []
        for start in range(0, len(chunks), 32):
            batch = chunks[start : start + 32]
            embeddings.extend(await embed_texts([chunk.text for chunk in batch]))

        delete_pdf(category, pdf_path.name)
        indexed = add_chunks(category, pdf_path.name, chunks, embeddings)
        print(f"indexed {indexed}")


if __name__ == "__main__":
    asyncio.run(main())
