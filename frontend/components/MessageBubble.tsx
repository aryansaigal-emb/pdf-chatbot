"use client";

import { AssistantMarkdown } from "@/components/AssistantMarkdown";
import { Message, Category, Citation } from "@/types";
import { CitationCard } from "@/components/CitationCard";
import { cn } from "@/lib/utils";

interface Props {
  message: Message;
  category: Category;
  onSelectCitation: (citation: Citation) => void;
}

export function MessageBubble({ message, category, onSelectCitation }: Props) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[84%]", isUser ? "items-end" : "items-start")}>
        <div
          className={cn(
            "whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm",
            isUser ? "rounded-br-md bg-emerald-500 text-slate-950" : "rounded-bl-md bg-slate-800 text-slate-100"
          )}
        >
          {isUser ? (
            message.content
          ) : (
            <AssistantMarkdown content={message.content} />
          )}
        </div>
        {!isUser && message.citations?.length ? (
          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-slate-400">
              Citations ({message.citations.length})
            </summary>
            <div className="mt-2 grid gap-2">
              {message.citations.map((citation, index) => (
                <CitationCard key={`${citation.pdf_name}-${citation.page_number}-${index}`} citation={citation} category={category} onSelect={onSelectCitation} />
              ))}
            </div>
          </details>
        ) : null}
      </div>
    </div>
  );
}
