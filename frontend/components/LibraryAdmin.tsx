"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, FileText, FolderOpen, Trash2 } from "lucide-react";
import { Category, PdfSummary } from "@/types";
import { CATEGORIES, categoryMeta } from "@/lib/categories";
import { deletePdf, listPdfs, pdfOpenUrl } from "@/lib/api";
import { CategoryDropdown } from "@/components/CategoryDropdown";
import { UploadModal } from "@/components/UploadModal";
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
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-500 text-slate-950 shadow-soft">
            <FolderOpen className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-bold">Library admin</h1>
            <p className="text-sm text-slate-400">{pdfs.length} documents in this category, {total} categories available</p>
          </div>
        </div>
        <button onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-800">
          <ArrowLeft className="h-4 w-4" />
          Back to chat
        </button>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 p-5">
        <section className="rounded-xl border border-slate-800 bg-slate-900 shadow-soft">
          <div className="border-b border-slate-800 p-5">
            <h2 className="text-lg font-bold">Upload a PDF</h2>
            <p className="mt-1 text-sm text-slate-400">Documents are parsed, chunked, and embedded into the chosen category.</p>
          </div>
          <div className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="mb-2 text-sm font-semibold text-slate-300">Category</p>
              <CategoryDropdown value={activeCategory} onChange={setActiveCategory} compact />
            </div>
            <button onClick={() => setUploadOpen(true)} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 font-bold text-slate-950 transition hover:bg-emerald-400">
              Upload PDF
            </button>
          </div>
        </section>
        <section className={cn("overflow-hidden rounded-xl border bg-slate-900 shadow-soft", meta.border)}>
          <div className="flex items-center justify-between border-b border-slate-800 p-5">
            <h2 className="font-bold">{meta.label}</h2>
            <span className="rounded-full border border-slate-700 px-3 py-1 text-sm font-semibold text-slate-300">{pdfs.length}</span>
          </div>
          {pdfs.length === 0 ? (
            <div className="p-8 text-center text-slate-400">No documents in this category.</div>
          ) : (
            <div className="divide-y divide-slate-800">
              {pdfs.map((pdf) => (
                <div key={pdf.pdf_name} className="flex flex-wrap items-center gap-4 p-5">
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
                  <button onClick={() => removePdf(pdf.pdf_name)} className="grid h-10 w-10 place-items-center rounded-lg border border-slate-700 text-slate-400 transition hover:bg-slate-800 hover:text-rose-300" title="Delete PDF">
                    <Trash2 className="h-4 w-4" />
                  </button>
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
