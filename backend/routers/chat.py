import re
import string

from fastapi import APIRouter, HTTPException, Query, Response
from fastapi.responses import FileResponse
from openai import APIStatusError

from models.schemas import CATEGORIES, ChatRequest, ChatResponse, Citation, PdfSummary, StoredChatMessage
from services.chat_history import load_session_messages, new_session_id, store_message
from services.embeddings import chat_completion, embed_texts
from services.pdf_storage import delete_stored_pdf, pdf_path_for, render_highlighted_page, render_highlighted_pdf
from services.vector_store import delete_pdf, list_pdfs, query_chunks

router = APIRouter(prefix="/api", tags=["chat"])
MAX_CONTEXT_CHUNKS = 4
MAX_RETURNED_CITATIONS = 1
STOPWORDS = {
    "a",
    "an",
    "and",
    "are",
    "as",
    "for",
    "in",
    "is",
    "it",
    "of",
    "on",
    "the",
    "to",
    "what",
    "which",
}
FORMULA_TERMS = {
    "area",
    "calculate",
    "calculation",
    "equation",
    "formula",
    "load",
    "moment",
    "pressure",
    "stress",
    "value",
}


def _query_terms(query: str) -> list[str]:
    words = [
        word.strip(string.punctuation).lower()
        for word in re.findall(r"[A-Za-z0-9_/-]+", query)
    ]
    return [word for word in words if len(word) > 2 and word not in STOPWORDS]


def _is_formula_query(query: str) -> bool:
    lower = query.lower()
    if any(term in lower for term in FORMULA_TERMS):
        return True
    return bool(re.search(r"[=+\-*/^√≤≥<>]|(?:\d+(?:\.\d+)?)", query))


def _definition_target(query: str) -> str | None:
    patterns = [
        r"\bwhat\s+is\s+(.+)",
        r"\bdefine\s+(.+)",
        r"\bdefinition\s+of\s+(.+)",
        r"\bmeaning\s+of\s+(.+)",
    ]
    cleaned = query.strip().rstrip("?!. ")
    for pattern in patterns:
        match = re.search(pattern, cleaned, re.IGNORECASE)
        if match:
            target = match.group(1).strip().strip(string.punctuation)
            return target.lower() if target else None
    return None


def _has_definition_cue(target: str, text: str) -> bool:
    escaped = re.escape(target)
    patterns = [
        rf"\b{escaped}\s*[:\-]\s*",
        rf"\b{escaped}\s+(is|means|refers to|can be defined as|is defined as)\b",
        rf"\bdefinition[s]?\s+.*\b{escaped}\b",
    ]
    return any(re.search(pattern, text) for pattern in patterns)


def _body_text(text: str) -> str:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    kept: list[str] = []
    for line in lines:
        lower = line.lower()
        if "copyright" in lower:
            continue
        if re.fullmatch(r"page\s+\d+\s+(of\s+\d+)?", lower):
            continue
        if len(line) < 80 and line.isupper():
            continue
        kept.append(line)
    return " ".join(kept) or " ".join(text.split())


def _proximity_bonus(terms: list[str], text: str) -> float:
    if len(terms) < 2:
        return 0.0
    positions = []
    for term in terms:
        position = text.find(term)
        if position < 0:
            return 0.0
        positions.append(position)
    span = max(positions) - min(positions)
    if span <= 120:
        return 4.0
    if span <= 280:
        return 2.0
    return 0.5


def _quality_penalty(raw_text: str, body_text: str, terms: list[str]) -> float:
    raw = " ".join(raw_text.split())
    body = body_text.lower()
    raw_lower = raw.lower()
    penalty = 0.0

    formula_like = bool(re.search(r"[=+\-*/^√≤≥<>]|(?:\b[A-Za-z]\s*=\s*)", raw))

    if len(body_text.split()) < 35 and not formula_like:
        penalty += 4.0
    if re.search(r"\bfigure\s+\d+\b", raw_lower) and len(body_text.split()) < 90:
        penalty += 5.0
    if "table of contents" in raw_lower or "index" == body.strip():
        penalty += 6.0
    if raw[:140].isupper() and len(body_text.split()) < 90:
        penalty += 4.0

    # If the query term appears only in repeated heading/header text, it is usually a bad citation.
    for term in terms:
        if term in raw_lower and term not in body:
            penalty += 5.0

    return penalty


def _definition_score(query: str, chunk: dict) -> float:
    raw_text = chunk["document"]
    text = _body_text(raw_text)
    lower_text = text.lower()
    raw_lower_text = " ".join(raw_text.split()).lower()
    terms = _query_terms(query)
    target = _definition_target(query)
    formula_query = _is_formula_query(query)
    score = -float(chunk.get("distance", 0)) * 4.0

    for term in terms:
        if term in lower_text:
            score += 3.0
        elif term in raw_lower_text:
            score += 0.4

    compact_query = " ".join(terms)
    if compact_query and compact_query in lower_text:
        score += 5.0
    score += _proximity_bonus(terms, lower_text)

    if formula_query:
        if re.search(r"[=+\-*/^√≤≥<>]", text):
            score += 8.0
        if re.search(r"\b(formula|equation|calculate|where|therefore|stress|load|moment|area|pressure)\b", lower_text):
            score += 5.0

    if target and target in lower_text:
        score += 3.0
        escaped = re.escape(target)
        definition_patterns = [
            rf"\b{escaped}\s*[:\-]\s*",
            rf"\b{escaped}\s+(is|means|refers to|can be defined as|is defined as)\b",
            rf"\bdefinition[s]?\s+.*\b{escaped}\b",
        ]
        if any(re.search(pattern, lower_text) for pattern in definition_patterns):
            score += 8.0

        target_index = lower_text.find(target)
        definition_index = min(
            [idx for idx in [lower_text.find("definition"), lower_text.find("defined as"), lower_text.find("means")] if idx >= 0]
            or [10_000]
        )
        if target_index >= 0 and abs(target_index - definition_index) < 280:
            score += 4.0

    score -= _quality_penalty(raw_text, text, terms)

    return score


def _precise_chunks(query: str, chunks: list[dict]) -> list[dict]:
    selected: list[dict] = []
    seen_pages: set[tuple[str, int]] = set()
    ranked = sorted(chunks, key=lambda item: _definition_score(query, item), reverse=True)
    if not ranked:
        return []

    max_chunks = MAX_CONTEXT_CHUNKS if _is_formula_query(query) else 1 if _definition_target(query) else min(MAX_CONTEXT_CHUNKS, 3)
    for chunk in ranked:
        metadata = chunk["metadata"]
        page_key = (metadata["pdf_name"], int(metadata["page_number"]))
        if page_key in seen_pages:
            continue
        seen_pages.add(page_key)
        selected.append(chunk)
        if len(selected) >= max_chunks:
            break
    return selected


def _context_from_chunks(chunks: list[dict]) -> str:
    lines: list[str] = []
    for idx, chunk in enumerate(chunks, start=1):
        metadata = chunk["metadata"]
        pdf_page = int(metadata["page_number"])
        display_page = int(metadata.get("display_page_number") or pdf_page)
        page_label = f"Page {display_page}"
        if display_page != pdf_page:
            page_label += f" (PDF page {pdf_page})"
        lines.append(
            f"Source {idx}: [{metadata['pdf_name']}, {page_label}]\n"
            f"{chunk['document']}"
        )
    return "\n\n".join(lines)


def _normalize_citation_name(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip().lower()


def _citations_from_answer(answer: str, chunks: list[dict]) -> list[Citation]:
    cited_pairs = {
        (_normalize_citation_name(pdf_name), page)
        for pdf_name, page in re.findall(r"\[([^,\]]+),\s*Page\s*(\d+)", answer)
    }
    cited_pages = {page for _pdf_name, page in cited_pairs}
    citations: list[Citation] = []
    seen_pairs: set[tuple[str, int]] = set()
    for chunk in chunks:
        metadata = chunk["metadata"]
        pdf_page = int(metadata["page_number"])
        display_page = int(metadata.get("display_page_number") or pdf_page)
        pair = (_normalize_citation_name(metadata["pdf_name"]), str(display_page))
        if cited_pairs and pair not in cited_pairs and str(display_page) not in cited_pages:
            continue
        dedupe_pair = (metadata["pdf_name"], pdf_page)
        if dedupe_pair in seen_pairs:
            continue
        seen_pairs.add(dedupe_pair)
        citations.append(
            Citation(
                pdf_name=metadata["pdf_name"],
                page_number=display_page,
                pdf_page_number=pdf_page,
                text_preview=_highlight_phrase(answer, chunk["document"]),
                chunk_text=chunk["document"],
            )
        )
        if len(citations) >= MAX_RETURNED_CITATIONS:
            break
    # If the model omitted citation syntax, expose accessed chunks so the UI still remains auditable.
    return citations or [
        Citation(
            pdf_name=chunk["metadata"]["pdf_name"],
            page_number=int(chunk["metadata"].get("display_page_number") or chunk["metadata"]["page_number"]),
            pdf_page_number=int(chunk["metadata"]["page_number"]),
            text_preview=_highlight_phrase(answer, chunk["document"]),
            chunk_text=chunk["document"],
        )
        for chunk in chunks[:MAX_RETURNED_CITATIONS]
    ]


def _repair_placeholder_citation(answer: str, citations: list[Citation]) -> str:
    if not citations or "PDF_NAME" not in answer:
        return answer
    first = citations[0]
    return answer.replace("PDF_NAME", first.pdf_name)


def _highlight_phrase(answer: str, chunk_text: str) -> str:
    body = _body_text(chunk_text)
    raw_lines = [line.strip() for line in chunk_text.splitlines() if line.strip()]
    answer_terms = set(_query_terms(answer))

    formula_answer = _is_formula_query(answer)
    if formula_answer and raw_lines:
        windows: list[str] = []
        for index, line in enumerate(raw_lines):
            window = " ".join(raw_lines[index : min(len(raw_lines), index + 3)])
            windows.append(window)

        def formula_score(window: str) -> int:
            lower = window.lower()
            score = sum(2 for term in answer_terms if term in lower)
            if re.search(r"[=+\-*/^√≤≥<>]", window):
                score += 8
            if re.search(r"\b(formula|equation|calculate|pressure|force|area|weight|piston)\b", lower):
                score += 5
            if re.match(r"^\d*\s*(calculate|pressure|p\s*=|formula|equation)\b", lower):
                score += 12
            if re.match(r"^\d*\s*(load|add|retrieve)\b", lower):
                score -= 10
            if re.search(r"\b(step|procedure|table)\b", lower):
                score -= 2
            return score

        best_window = max(windows, key=formula_score)
        if formula_score(best_window) > 0:
            return re.sub(r"^\d+\s+", "", best_window).strip()[:240]

    sentences = re.split(r"(?<=[.!?:;])\s+", body)
    best_sentence = ""
    best_score = -1
    for sentence in sentences:
        lower = sentence.lower()
        score = sum(1 for term in answer_terms if term in lower)
        if formula_answer and re.search(r"[=+\-*/^√≤≥<>]|\b(formula|equation|calculate)\b", sentence, re.IGNORECASE):
            score += 4
        if score > best_score and len(sentence.split()) >= 6:
            best_sentence = sentence
            best_score = score
    if best_sentence:
        return best_sentence[:240]
    return body[:240]


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    if request.category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")

    session_id = request.session_id or new_session_id()

    try:
        query_embedding = (await embed_texts([request.query]))[0]
    except APIStatusError as exc:
        detail = exc.response.json().get("error", {}).get("message", str(exc))
        raise HTTPException(status_code=502, detail=f"Embedding request failed: {detail}") from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Embedding request failed: {exc}") from exc

    chunks = _precise_chunks(request.query, query_chunks(request.category, query_embedding, n_results=20))
    if not chunks:
        answer = "I could not find relevant information in the indexed documents."
        await store_message(session_id=session_id, category=request.category, role="user", content=request.query)
        await store_message(
            session_id=session_id,
            category=request.category,
            role="assistant",
            content=answer,
            citations=[],
        )
        return ChatResponse(answer=answer, citations=[], sources_accessed=[], session_id=session_id)

    history = [message.model_dump() for message in request.chat_history[-6:]]
    try:
        answer = await chat_completion(request.query, _context_from_chunks(chunks), history)
    except APIStatusError as exc:
        detail = exc.response.json().get("error", {}).get("message", str(exc))
        raise HTTPException(status_code=502, detail=f"Chat request failed: {detail}") from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Chat request failed: {exc}") from exc

    citations = _citations_from_answer(answer, chunks)
    answer = _repair_placeholder_citation(answer, citations)
    sources = sorted({citation.pdf_name for citation in citations})
    await store_message(session_id=session_id, category=request.category, role="user", content=request.query)
    await store_message(
        session_id=session_id,
        category=request.category,
        role="assistant",
        content=answer,
        citations=citations,
    )
    return ChatResponse(answer=answer, citations=citations, sources_accessed=sources, session_id=session_id)


@router.get("/pdfs/{category}", response_model=list[PdfSummary])
async def pdfs(category: str):
    if category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    return list_pdfs(category)


@router.get("/pdfs/{category}/{pdf_name:path}/open")
async def open_pdf(category: str, pdf_name: str):
    if category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    pdf_path = pdf_path_for(category, pdf_name)
    if not pdf_path:
        raise HTTPException(status_code=404, detail="Stored PDF file not found")
    return FileResponse(
        path=pdf_path,
        media_type="application/pdf",
        filename=pdf_path.name,
        headers={"Content-Disposition": f'inline; filename="{pdf_path.name}"'},
    )


@router.delete("/pdfs/{category}/{pdf_name:path}")
async def remove_pdf(category: str, pdf_name: str):
    if category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    deleted_chunks = delete_pdf(category, pdf_name)
    deleted_file = delete_stored_pdf(category, pdf_name)
    return {"status": "success", "deleted_chunks": deleted_chunks, "deleted_file": deleted_file}


@router.get("/history/{session_id}", response_model=list[StoredChatMessage])
async def history(session_id: str):
    return await load_session_messages(session_id)


@router.get("/pdf-page")
async def pdf_page(
    category: str = Query(...),
    pdf_name: str = Query(...),
    page_number: int = Query(..., ge=1),
    text: str = Query(""),
):
    if category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    try:
        image = render_highlighted_page(category, pdf_name, page_number, text)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(content=image, media_type="image/png")


@router.get("/pdf-highlight")
async def pdf_highlight(
    category: str = Query(...),
    pdf_name: str = Query(...),
    page_number: int = Query(..., ge=1),
    display_page_number: int | None = Query(None, ge=1),
    text: str = Query(""),
):
    if category not in CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    try:
        highlighted_pdf = render_highlighted_pdf(category, pdf_name, page_number, text, display_page_number)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    safe_name = pdf_name.replace('"', "").removesuffix(".pdf")
    return Response(
        content=highlighted_pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{safe_name}-highlighted.pdf"'},
    )
