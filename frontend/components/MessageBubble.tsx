"use client";

import { AssistantMarkdown } from "@/components/AssistantMarkdown";
import { Message, Category, Citation } from "@/types";
import { CitationCard } from "@/components/CitationCard";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface Props {
  message: Message;
  category: Category;
  onSelectCitation: (citation: Citation) => void;
}

export function MessageBubble({ message, category, onSelectCitation }: Props) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex w-full gap-3", isUser ? "justify-end" : "justify-start")}>
      {!isUser && <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-800 text-sm font-bold text-slate-300">AI</div>}
      <div className={cn("max-w-[84%]", isUser ? "items-end" : "items-start")}>
        <div
          className={cn(
            "whitespace-pre-wrap rounded-lg px-4 py-3 text-sm leading-6 shadow-sm",
            isUser ? "bg-emerald-500 text-slate-950" : "border border-slate-800 bg-slate-900 text-slate-100"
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
            <summary className="cursor-pointer list-none">
              <Badge variant="outline" className="border-slate-700 text-slate-300">Citations ({message.citations.length})</Badge>
            </summary>
            <div className="mt-2 grid gap-2">
              {message.citations.map((citation, index) => (
                <CitationCard key={`${citation.pdf_name}-${citation.page_number}-${index}`} citation={citation} category={category} onSelect={onSelectCitation} />
              ))}
            </div>
          </details>
        ) : null}
      </div>
      {isUser && <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-500 text-sm font-bold text-slate-950">You</div>}
    </div>
  );
}
