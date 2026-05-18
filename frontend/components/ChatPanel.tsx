"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Bot, SendHorizonal, Sparkles } from "lucide-react";
import { Message, Category, Citation } from "@/types";
import { MessageBubble } from "@/components/MessageBubble";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
              <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-lg border border-slate-700 bg-slate-800/80">
                <Bot className="h-7 w-7 text-emerald-300" />
              </div>
              <Badge className={category ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-300"}>
                {category ? "Ready for questions" : "Waiting for category"}
              </Badge>
              <h2 className="mt-3 text-lg font-bold text-slate-100">{category ? "Ask a question" : "Select a category"}</h2>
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
                <div className="grid w-full max-w-xl gap-2 rounded-lg border border-slate-800 bg-slate-900 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                    Reading sources
                  </div>
                  <Skeleton className="h-3 w-5/6 bg-slate-800" />
                  <Skeleton className="h-3 w-2/3 bg-slate-800" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>
      <form onSubmit={submit} className="border-t border-slate-800 p-4">
        <div className="flex items-end gap-3 rounded-lg border border-slate-700 bg-slate-950/80 p-2 transition focus-within:border-emerald-400">
          <Textarea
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
            className="max-h-36 min-h-11 flex-1 border-0 bg-transparent px-2 py-3 focus:border-0 focus:ring-0"
          />
          <Tooltip>
            <TooltipTrigger render={<span />}>
              <Button type="submit" size="icon" disabled={!category || loading || !input.trim()} aria-label="Send message" className="shrink-0">
                <SendHorizonal className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Send message</p>
            </TooltipContent>
          </Tooltip>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">Enter</kbd> to send <span className="text-slate-700">/</span>{" "}
          <kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">Shift</kbd> +{" "}
          <kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">Enter</kbd> for newline.
        </p>
      </form>
    </section>
  );
}
