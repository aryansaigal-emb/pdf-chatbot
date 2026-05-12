"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { SendHorizonal } from "lucide-react";
import { Message, Category, Citation } from "@/types";
import { MessageBubble } from "@/components/MessageBubble";
import { sendChat } from "@/lib/api";

interface Props {
  category: Category | "";
  messages: Message[];
  setMessages: (messages: Message[]) => void;
  sessionId: string;
  setSessionId: (sessionId: string) => void;
  onSources: (sources: Citation[]) => void;
  onError: (message: string) => void;
}

export function ChatPanel({ category, messages, setMessages, sessionId, setSessionId, onSources, onError }: Props) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const query = input.trim();
    if (!query || !category || loading) return;

    const userMessage: Message = { id: crypto.randomUUID(), role: "user", content: query, timestamp: new Date() };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const history = nextMessages.slice(-6).map((message) => ({ role: message.role, content: message.content }));
      const result = await sendChat(query, category, history, sessionId);
      if (result.session_id && result.session_id !== sessionId) {
        setSessionId(result.session_id);
      }
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.answer,
        citations: result.citations,
        sourcesAccessed: result.sources_accessed,
        timestamp: new Date(),
      };
      setMessages([...nextMessages, assistantMessage]);
      onSources(result.citations.slice(0, 1));
    } catch (error: any) {
      onError(error?.response?.data?.detail ?? "The assistant could not answer right now. Check the backend and API key.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-6">
        {messages.length === 0 ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-slate-700 bg-slate-800/80 text-3xl">□</div>
              <h2 className="text-lg font-bold text-slate-100">{category ? "Ask a question" : "Select a category"}</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
                {category ? "Ask about the indexed documents in this category." : "Choose an engineering library above to begin chatting with its documents."}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-5">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} category={category || "civil"} onSelectCitation={(citation) => onSources([citation])} />
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="flex gap-1 rounded-2xl rounded-bl-md bg-slate-800 px-4 py-3">
                  <span className="typing-dot h-2 w-2 rounded-full bg-slate-300" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-slate-300" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-slate-300" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>
      <form onSubmit={submit} className="border-t border-slate-800 p-4">
        <div className="flex items-end gap-3 rounded-2xl border border-slate-700 bg-slate-950/80 p-2 transition focus-within:border-emerald-400">
          <textarea
            value={input}
            disabled={!category || loading}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder={category ? "Ask about your engineering documents..." : "Pick a category first..."}
            className="max-h-36 min-h-11 flex-1 resize-none bg-transparent px-2 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={!category || loading || !input.trim()}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500"
            title="Send"
          >
            <SendHorizonal className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Press Enter to send, Shift+Enter for newline.</p>
      </form>
    </section>
  );
}
