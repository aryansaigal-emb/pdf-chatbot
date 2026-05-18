"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { Category, Citation } from "@/types";
import { categoryMeta } from "@/lib/categories";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface Props {
  citation: Citation;
  category: Category;
  onSelect: (citation: Citation) => void;
}

export function CitationCard({ citation, category, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const meta = categoryMeta(category);

  return (
    <button
      type="button"
      onClick={() => {
        onSelect(citation);
        setExpanded((value) => !value);
      }}
      className={cn(
        "w-full rounded-lg border border-slate-700 bg-slate-950/60 p-3 text-left transition hover:border-slate-500",
        expanded && meta.border
      )}
    >
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-800 text-slate-300">
          <FileText className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-slate-100">{citation.pdf_name}</span>
          <span className="text-xs text-slate-400">{citation.text_preview}</span>
        </span>
        <Badge className={cn(meta.bg, "text-slate-950")}>
          Page {citation.page_number}
          {citation.pdf_page_number && citation.pdf_page_number !== citation.page_number ? ` / PDF ${citation.pdf_page_number}` : ""}
        </Badge>
      </div>
      {expanded && (
        <div className="scrollbar-thin mt-3 max-h-32 overflow-auto rounded-md bg-slate-900 p-3 text-xs leading-5 text-slate-300">
          {citation.chunk_text}
        </div>
      )}
    </button>
  );
}
