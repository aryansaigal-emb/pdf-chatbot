"use client";

import { useState } from "react";
import { ExternalLink, FileX, Library } from "lucide-react";
import { Category, Citation } from "@/types";
import { categoryMeta } from "@/lib/categories";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  category: Category | "";
  sources: Citation[];
  onManageLibrary: () => void;
}

export function PDFViewer({ category, sources, onManageLibrary }: Props) {
  const meta = category ? categoryMeta(category) : null;
  const pageImageUrl = (source: Citation) => {
    const params = new URLSearchParams({
      category: category || "",
      pdf_name: source.pdf_name,
      page_number: String(source.pdf_page_number ?? source.page_number),
      text: source.text_preview || source.chunk_text.slice(0, 180),
    });
    return `/api/pdf-page?${params.toString()}`;
  };
  const highlightedPdfUrl = (source: Citation) => {
    const params = new URLSearchParams({
      category: category || "",
      pdf_name: source.pdf_name,
      page_number: String(source.pdf_page_number ?? source.page_number),
      display_page_number: String(source.page_number),
      text: source.text_preview || source.chunk_text.slice(0, 180),
    });
    return `/api/pdf-highlight?${params.toString()}`;
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-slate-950/45">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-800 text-slate-300">
            <Library className="h-4 w-4" />
          </span>
          <h2 className="font-bold text-slate-100">Document preview</h2>
        </div>
        <Button onClick={onManageLibrary} variant="outline" size="sm">
          Manage library
        </Button>
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-auto p-5">
        {sources.length === 0 ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-lg border border-slate-700 bg-slate-900">
                <FileX className="h-7 w-7 text-slate-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-100">No PDF selected</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">Pick a category and ask a question, or click a citation to preview the source.</p>
            </div>
          </div>
        ) : (
          <div className="grid animate-[fadeIn_.25s_ease-out] gap-4">
            {sources.slice(0, 1).map((source, index) => (
              <article key={`${source.pdf_name}-${source.page_number}-${index}`} className={cn("rounded-lg border bg-slate-900 p-4 shadow-soft", meta?.border ?? "border-slate-700")}>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <Badge className={cn(meta?.bg ?? "bg-slate-300", "text-slate-950")}>{source.pdf_name}</Badge>
                  <Badge variant="outline" className="border-slate-700 text-slate-300">
                    Page {source.page_number}
                    {source.pdf_page_number && source.pdf_page_number !== source.page_number ? ` / PDF ${source.pdf_page_number}` : ""}
                  </Badge>
                  {category && (
                    <a
                      href={highlightedPdfUrl(source)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open highlighted PDF
                    </a>
                  )}
                </div>
                {category && <HighlightedPageImage src={pageImageUrl(source)} source={source} />}
                <div className="scrollbar-thin max-h-72 overflow-auto rounded-md bg-slate-950 p-4 font-mono text-xs leading-6 text-slate-300">{source.chunk_text}</div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function HighlightedPageImage({ src, source }: { src: string; source: Citation }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100 shadow-soft">
        Original PDF page unavailable for <span className="font-semibold">{source.pdf_name}</span>. Re-upload this PDF once through the app to enable page rendering and highlights for future answers.
      </div>
    );
  }

  return (
    <div className="scrollbar-thin mb-4 max-h-[30rem] overflow-auto rounded-lg border border-slate-800 bg-white p-2">
      <img
        src={src}
        alt={`${source.pdf_name} page ${source.page_number} with highlighted citation`}
        className="mx-auto max-w-full rounded-md bg-white"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
