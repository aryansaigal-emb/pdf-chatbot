from pathlib import Path
from uuid import uuid4

import chromadb
from chromadb.config import Settings

from models.schemas import CATEGORIES
from services.pdf_parser import TextChunk

CHROMA_PATH = Path(__file__).resolve().parent.parent / "chroma_db"


client = chromadb.PersistentClient(
    path=str(CHROMA_PATH),
    settings=Settings(anonymized_telemetry=False),
)


def get_collection(category: str):
    if category not in CATEGORIES:
        raise ValueError(f"Unsupported category: {category}")
    return client.get_or_create_collection(
        name=category,
        metadata={"hnsw:space": "cosine"},
    )


def add_chunks(category: str, pdf_name: str, chunks: list[TextChunk], embeddings: list[list[float]]) -> int:
    if not chunks:
        return 0
    collection = get_collection(category)
    ids = [f"{pdf_name}:{chunk.chunk_index}:{uuid4().hex}" for chunk in chunks]
    collection.add(
        ids=ids,
        embeddings=embeddings,
        documents=[chunk.text for chunk in chunks],
        metadatas=[
            {
                "pdf_name": pdf_name,
                "page_number": chunk.page_number,
                "display_page_number": chunk.display_page_number or chunk.page_number,
                "chunk_index": chunk.chunk_index,
                "text_preview": chunk.text_preview,
            }
            for chunk in chunks
        ],
    )
    return len(chunks)


def query_chunks(category: str, query_embedding: list[float], n_results: int = 5) -> list[dict]:
    collection = get_collection(category)
    if collection.count() == 0:
        return []
    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=n_results,
        include=["documents", "metadatas", "distances"],
    )
    documents = result.get("documents", [[]])[0]
    metadatas = result.get("metadatas", [[]])[0]
    distances = result.get("distances", [[]])[0]
    return [
        {"document": doc, "metadata": metadata, "distance": distance}
        for doc, metadata, distance in zip(documents, metadatas, distances)
    ]


def list_pdfs(category: str) -> list[dict]:
    collection = get_collection(category)
    data = collection.get(include=["metadatas"])
    counts: dict[str, int] = {}
    for metadata in data.get("metadatas", []):
        pdf_name = metadata.get("pdf_name")
        if pdf_name:
            counts[pdf_name] = counts.get(pdf_name, 0) + 1
    return [{"pdf_name": name, "chunk_count": count} for name, count in sorted(counts.items())]


def delete_pdf(category: str, pdf_name: str) -> int:
    collection = get_collection(category)
    existing = collection.get(where={"pdf_name": pdf_name}, include=["metadatas"])
    ids = existing.get("ids", [])
    if ids:
        collection.delete(ids=ids)
    return len(ids)
