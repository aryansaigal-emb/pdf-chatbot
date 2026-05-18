from typing import Literal

from pydantic import BaseModel, Field


Category = Literal["civil", "electrical", "piping", "quality", "instrument_control"]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1)
    category: Category
    chat_history: list[ChatMessage] = []
    session_id: str | None = None


class Citation(BaseModel):
    pdf_name: str
    page_number: int
    pdf_page_number: int | None = None
    text_preview: str
    chunk_text: str


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation]
    sources_accessed: list[str]
    session_id: str | None = None


class StoredChatMessage(BaseModel):
    id: str | None = None
    session_id: str
    category: str
    role: str
    content: str
    citations: list[Citation] = []
    created_at: str | None = None


class UploadResponse(BaseModel):
    status: str
    chunks_indexed: int
    pdf_name: str


class PdfSummary(BaseModel):
    pdf_name: str
    chunk_count: int


CATEGORIES: tuple[str, ...] = (
    "civil",
    "electrical",
    "piping",
    "quality",
    "instrument_control",
)
