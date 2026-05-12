"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { Upload, X } from "lucide-react";
import { Category } from "@/types";
import { CategoryDropdown } from "@/components/CategoryDropdown";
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

  if (!open) return null;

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

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-slate-900 shadow-soft">
        <div className="flex items-center justify-between border-b border-slate-800 p-5">
          <div>
            <h2 className="text-lg font-bold text-slate-100">Upload a PDF</h2>
            <p className="mt-1 text-sm text-slate-400">Documents are parsed, chunked, and embedded into the chosen category.</p>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100" title="Close">
            <X className="h-5 w-5" />
          </button>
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
              className="block w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-300 file:mr-4 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-slate-100"
            />
          </label>
          <button
            onClick={submit}
            disabled={!file || loading}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500"
          >
            <Upload className="h-4 w-4" />
            {loading ? "Indexing" : "Upload"}
          </button>
        </div>
        {status && <div className="border-t border-slate-800 px-5 py-4 text-sm text-slate-300">{status}</div>}
      </div>
    </div>
  );
}
