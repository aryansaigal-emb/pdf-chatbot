# Engineering RAG Assistant

A production-ready RAG chatbot for engineering document Q&A. Upload PDFs into one of five engineering categories, ask questions, and receive grounded answers with source citations and chunk previews.

## Prerequisites

- Python 3.11+
- Node.js 18+
- An OpenRouter API key

## Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn main:app --reload --host 127.0.0.1 --port 8002
```

Edit `backend/.env` and set:

```env
OPENROUTER_API_KEY=your_key_here
EMBEDDING_MODEL=openai/text-embedding-3-large
CHAT_MODEL=openai/gpt-4o-mini
```

The original requested embedding slug, `openai/text-embedding-large-5.5`, is not currently available on OpenRouter. Use `openai/text-embedding-3-large`, which is OpenRouter's current OpenAI large embedding model.

## Supabase Chat History

Create a Supabase project at `https://supabase.com/dashboard/projects`, then open **SQL Editor** and run the SQL from `supabase_chat_history.sql`.

Useful links:

- Supabase projects: `https://supabase.com/dashboard/projects`
- SQL Editor: `https://supabase.com/dashboard/project/_/sql`
- API keys: `https://supabase.com/dashboard/project/_/settings/api`

Or paste this SQL:

```sql
create table if not exists public.rag_chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  category text not null check (category in ('civil', 'electrical', 'piping', 'quality', 'instrument_control')),
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists rag_chat_messages_session_created_idx
on public.rag_chat_messages (session_id, created_at);

alter table public.rag_chat_messages enable row level security;

create policy "service role can manage rag chat messages"
on public.rag_chat_messages
for all
using (auth.role() = 'service_role')
with check (auth.role() = 'service_role');
```

Then add these to `backend/.env`:

```env
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
SUPABASE_CHAT_TABLE=rag_chat_messages
```

Use the service role key only on the backend. Never expose it in the frontend.

## Frontend Setup

```powershell
cd frontend
npm install
Copy-Item .env.local.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Using the App

1. Select one of the engineering categories.
2. Open **Manage library** or **Upload PDF**.
3. Upload PDFs into the selected category.
4. Ask questions in the chat panel.
5. Review citations under assistant answers and source chunks in the document preview panel.

## Persistence

ChromaDB stores indexed chunks under `backend/chroma_db`. The data persists between backend restarts. Delete that folder only if you want to rebuild all vector indexes.
