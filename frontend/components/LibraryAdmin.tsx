"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, FileText, FolderOpen, Trash2 } from "lucide-react";
import { Category, PdfSummary } from "@/types";
import { CATEGORIES, categoryMeta } from "@/lib/categories";
import { deletePdf, listPdfs, pdfOpenUrl } from "@/lib/api";
import { CategoryDropdown } from "@/components/CategoryDropdown";
import { UploadModal } from "@/components/UploadModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface Props {
  category: Category | "";
  onBack: () => void;
  onToast: (message: string) => void;
}

export function LibraryAdmin({ category, onBack, onToast }: Props) {
  const [activeCategory, setActiveCategory] = useState<Category>((category || "civil") as Category);
  const [pdfs, setPdfs] = useState<PdfSummary[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const meta = categoryMeta(activeCategory);

  useEffect(() => {
    listPdfs(activeCategory).then(setPdfs).catch(() => setPdfs([]));
  }, [activeCategory, uploadOpen]);

  async function refreshPdfs() {
    setPdfs(await listPdfs(activeCategory));
  }

  async function removePdf(pdfName: string) {
    const confirmed = window.confirm(`Delete ${pdfName} from this library? This removes its indexed chunks and stored PDF.`);
    if (!confirmed) return;
    try {
      const result = await deletePdf(activeCategory, pdfName);
      onToast(`${pdfName} deleted (${result.deleted_chunks} chunks removed)`);
      await refreshPdfs();
    } catch (error: any) {
      onToast(error?.response?.data?.detail ?? "Could not delete this PDF.");
    }
  }

  const total = CATEGORIES.length;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/85 px-5 py-4">
        <div className="flex items-center gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-lg bg-emerald-500 text-slate-950 shadow-soft">
            <FolderOpen className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-bold">Library admin</h1>
            <p className="text-sm text-slate-400">{pdfs.length} documents in this category, {total} categories available</p>
          </div>
        </div>
        <Button onClick={onBack} variant="outline" className="h-11">
          <ArrowLeft className="h-4 w-4" />
          Back to chat
        </Button>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 p-5">
        <Tabs value={activeCategory} onValueChange={(value) => setActiveCategory(value as Category)}>
          <TabsList className="flex h-auto flex-wrap gap-2 bg-transparent p-0">
          {CATEGORIES.map((item) => (
            <TabsTrigger
              key={item.value}
              value={item.value}
              className={cn(
                "h-9 flex-none rounded-lg border px-3 text-sm font-semibold",
                activeCategory === item.value ? "border-emerald-400 bg-emerald-400/10 text-emerald-200" : "border-slate-700 text-slate-300 hover:bg-slate-800"
              )}
            >
              {item.shortLabel}
              {activeCategory === item.value ? <Badge variant="secondary" className="bg-slate-800 text-slate-300">{pdfs.length}</Badge> : null}
            </TabsTrigger>
          ))}
          </TabsList>
        </Tabs>
        <section className="rounded-lg border border-slate-800 bg-slate-900 shadow-soft">
          <div className="border-b border-slate-800 p-5">
            <h2 className="font-bold text-slate-100">Upload a PDF</h2>
            <p className="mt-1 text-sm text-slate-400">Documents are parsed, chunked, and embedded into the chosen category.</p>
          </div>
          <div className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="mb-2 text-sm font-semibold text-slate-300">Category</p>
              <CategoryDropdown value={activeCategory} onChange={setActiveCategory} compact />
            </div>
            <Button onClick={() => setUploadOpen(true)} className="h-12 px-5 font-bold">
              Upload PDF
            </Button>
          </div>
        </section>
        <section className={cn("overflow-hidden rounded-lg border bg-slate-900 shadow-soft", meta.border)}>
          <div className="flex items-center justify-between border-b border-slate-800 p-5">
            <h2 className="font-bold">{meta.label}</h2>
            <Badge variant="outline" className="border-slate-700 text-slate-300">{pdfs.length}</Badge>
          </div>
          {pdfs.length === 0 ? (
            <div className="p-8 text-center text-slate-400">No documents in this category.</div>
          ) : (
            <div>
              {pdfs.map((pdf) => (
                <div key={pdf.pdf_name}>
                  <div className="flex flex-wrap items-center gap-4 p-5">
                    <span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-800 text-slate-300">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-100">{pdf.pdf_name}</p>
                      <p className="text-sm text-slate-400">{pdf.chunk_count} chunks indexed</p>
                    </div>
                    <a href={pdfOpenUrl(activeCategory, pdf.pdf_name)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800" title="Open PDF">
                      <ExternalLink className="h-4 w-4" />
                      Open
                    </a>
                    <Tooltip>
                      <TooltipTrigger render={<span />}>
                        <Button onClick={() => removePdf(pdf.pdf_name)} variant="outline" size="icon" className="text-slate-400 hover:text-rose-300" aria-label="Delete PDF">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Delete PDF</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  <div className="h-px w-full bg-slate-800" />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      <UploadModal open={uploadOpen} category={activeCategory} onClose={() => setUploadOpen(false)} onUploaded={onToast} />
    </main>
  );
}
