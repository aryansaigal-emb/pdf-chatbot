"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { Upload, X } from "lucide-react";
import { Category } from "@/types";
import { CategoryDropdown } from "@/components/CategoryDropdown";
import { Button } from "@/components/ui/button";
import { uploadPdf } from "@/lib/api";

interface Props {
  open: boolean;
  category: Category | "";
  onClose: () => void;
  onUploaded: (message: string) => void;
}

export function UploadModal({ open, category, onClose, onUploaded }: Props) {
  const [selectedCategory, setSelectedCategory] = useState<Category>((category || "civil") as Category);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (category) {
      setSelectedCategory(category);
    }
  }, [category, open]);

  async function submit() {
    if (!file) return;
    setLoading(true);
    setStatus("Uploading and indexing...");
    try {
      const result = await uploadPdf(file, selectedCategory);
      const message = `${result.pdf_name}: ${result.chunks_indexed} chunks indexed`;
      setStatus(message);
      onUploaded(message);
      setFile(null);
    } catch (error: any) {
      setStatus(error?.response?.data?.detail ?? "Upload failed. Try another PDF or check the backend.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl rounded-lg border border-slate-700 bg-slate-900 shadow-soft">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 p-5">
          <div>
            <h2 className="text-lg font-bold text-slate-100">Upload a PDF</h2>
            <p className="mt-1 text-sm text-slate-400">Documents are parsed, chunked, and embedded into the chosen category.</p>
          </div>
          <Button onClick={onClose} variant="ghost" size="icon" aria-label="Close">
            <X className="h-5 w-5" />
          </Button>
        </div>
        <div className="grid gap-5 p-5 md:grid-cols-[1fr_1.2fr_auto] md:items-end">
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-300">Category</p>
            <CategoryDropdown value={selectedCategory} onChange={setSelectedCategory} compact />
          </div>
          <label>
            <p className="mb-2 text-sm font-semibold text-slate-300">PDF file</p>
            <input
              type="file"
              accept=".pdf"
              onChange={(event: ChangeEvent<HTMLInputElement>) => setFile(event.target.files?.[0] ?? null)}
              className="flex h-12 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none transition file:mr-4 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-slate-100 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/30"
            />
          </label>
          <Button onClick={submit} disabled={!file || loading} className="h-12 px-5 font-bold">
            <Upload className="h-4 w-4" />
            {loading ? "Indexing" : "Upload"}
          </Button>
        </div>
        {loading && (
          <div className="mx-5 mb-4 h-2 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-2/3 rounded-full bg-emerald-500" />
          </div>
        )}
        {status && <div className="border-t border-slate-800 px-5 py-4 text-sm text-slate-300">{status}</div>}
      </div>
    </div>
  );
}
