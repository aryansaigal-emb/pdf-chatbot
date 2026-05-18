import os

from dotenv import load_dotenv
from openai import AsyncOpenAI

load_dotenv()

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "openai/text-embedding-3-large")
CHAT_MODEL = os.getenv("CHAT_MODEL", "openai/gpt-4o-mini")

SYSTEM_PROMPT = """You are an engineering document assistant. Answer questions strictly based on the
provided context chunks. Use the best matching source chunks to answer directly when they contain
related information. Always cite your sources inline by copying the exact PDF name and page
from the source heading, for example [Some Manual.pdf, Page 12]. Never write the literal placeholder
PDF_NAME. If the context is unrelated to the question, say "I could not find relevant information
in the indexed documents."
Formula, equation, table, symbol, and calculation text in the context is valid evidence.
When a formula is present, reproduce it clearly, explain the variables if the context provides them,
and apply it to the user's question when enough values are supplied.
Prefer the single most direct source. Add a second citation only when it contributes different information.
Do not hallucinate or use outside knowledge."""


def _client() -> AsyncOpenAI:
    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        raise RuntimeError("OPENROUTER_API_KEY is not configured")
    return AsyncOpenAI(
        api_key=api_key,
        base_url=OPENROUTER_BASE_URL,
        default_headers={
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "Engineering RAG Assistant",
        },
    )


async def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    response = await _client().embeddings.create(model=EMBEDDING_MODEL, input=texts)
    return [item.embedding for item in response.data]


async def chat_completion(query: str, context_block: str, chat_history: list[dict]) -> str:
    history = chat_history[-6:]
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": f"Context chunks:\n{context_block}\n\nQuestion: {query}",
        },
    ]
    if history:
        messages.insert(
            1,
            {
                "role": "user",
                "content": "Recent chat history for continuity only:\n"
                + "\n".join(f"{m['role']}: {m['content']}" for m in history),
            },
        )
    response = await _client().chat.completions.create(
        model=CHAT_MODEL,
        messages=messages,
        temperature=0.1,
    )
    return response.choices[0].message.content or ""
