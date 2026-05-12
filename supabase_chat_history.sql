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
