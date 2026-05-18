from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from openai import APIStatusError

from models.schemas import CATEGORIES, UploadResponse
from services.embeddings import embed_texts
from services.pdf_parser import parse_pdf_path
from services.pdf_storage import save_uploaded_pdf
from services.vector_store import add_chunks, delete_pdf

router = APIRouter(prefix="/api", tags=["upload"])


@router.post("/upload", response_model=UploadResponse)
async def upload_pdf(file: UploadFile = File(...), category: str = Form(...)):
    if category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    pdf_name, pdf_path = await save_uploaded_pdf(file, category)
    chunks = parse_pdf_path(pdf_path)
    if not chunks:
        raise HTTPException(status_code=400, detail="No readable text found in PDF")

    try:
        embeddings = await embed_texts([chunk.text for chunk in chunks])
    except APIStatusError as exc:
        detail = exc.response.json().get("error", {}).get("message", str(exc))
        raise HTTPException(status_code=502, detail=f"Embedding request failed: {detail}") from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Embedding request failed: {exc}") from exc

    delete_pdf(category, pdf_name)
    indexed = add_chunks(category, pdf_name, chunks, embeddings)
    return UploadResponse(status="success", chunks_indexed=indexed, pdf_name=pdf_name)
