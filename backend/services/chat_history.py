import os
from uuid import uuid4

import httpx
from dotenv import load_dotenv

from models.schemas import Citation

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_ANON_KEY")
TABLE_NAME = os.getenv("SUPABASE_CHAT_TABLE", "rag_chat_messages")


def new_session_id() -> str:
    return uuid4().hex


def is_enabled() -> bool:
    return bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)


def _headers() -> dict[str, str]:
    return {
        "apikey": SUPABASE_SERVICE_ROLE_KEY or "",
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }


async def store_message(
    *,
    session_id: str,
    category: str,
    role: str,
    content: str,
    citations: list[Citation] | None = None,
) -> None:
    if not is_enabled():
        return
    payload = {
        "session_id": session_id,
        "category": category,
        "role": role,
        "content": content,
        "citations": [citation.model_dump() for citation in citations or []],
    }
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(f"{SUPABASE_URL}/rest/v1/{TABLE_NAME}", headers=_headers(), json=payload)
            response.raise_for_status()
    except httpx.HTTPError:
        # Chat should remain usable even while Supabase credentials or policies are being configured.
        return


async def load_session_messages(session_id: str) -> list[dict]:
    if not is_enabled():
        return []
    params = {
        "session_id": f"eq.{session_id}",
        "select": "*",
        "order": "created_at.asc",
    }
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(f"{SUPABASE_URL}/rest/v1/{TABLE_NAME}", headers=_headers(), params=params)
            response.raise_for_status()
            return response.json()
    except httpx.HTTPError:
        return []
