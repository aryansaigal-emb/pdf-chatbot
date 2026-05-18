"use client";

import { useEffect, useState } from "react";
import { FileText, FolderOpen, Upload } from "lucide-react";
import { Category, Citation, Message } from "@/types";
import { CategoryDropdown } from "@/components/CategoryDropdown";
import { ChatPanel } from "@/components/ChatPanel";
import { LibraryAdmin } from "@/components/LibraryAdmin";
import { PDFViewer } from "@/components/PDFViewer";
import { UploadModal } from "@/components/UploadModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { categoryMeta } from "@/lib/categories";
import { loadHistory } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function Page() {
  const [category, setCategory] = useState<Category | "">("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [sources, setSources] = useState<Citation[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const stored = window.localStorage.getItem("rag-session-id") || crypto.randomUUID();
    window.localStorage.setItem("rag-session-id", stored);
    setSessionId(stored);
    loadHistory(stored)
      .then((history) => {
        if (!history.length) return;
        setMessages(
          history.map((item) => ({
            id: item.id ?? crypto.randomUUID(),
            role: item.role,
            content: item.content,
            citations: item.citations,
            timestamp: item.created_at ? new Date(item.created_at) : new Date(),
          }))
        );
      })
      .catch(() => undefined);
  }, []);

  function updateSessionId(next: string) {
    setSessionId(next);
    window.localStorage.setItem("rag-session-id", next);
  }

  function changeCategory(next: Category) {
    if (messages.length && next !== category) {
      const confirmed = window.confirm("Changing category clears the current chat history. Continue?");
      if (!confirmed) return;
      setMessages([]);
      setSources([]);
      updateSessionId(crypto.randomUUID());
    }
    setCategory(next);
  }

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3500);
  }

  if (libraryOpen) {
    return <LibraryAdmin category={category} onBack={() => setLibraryOpen(false)} onToast={showToast} />;
  }

  const meta = category ? categoryMeta(category) : null;

  return (
    <main className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      <header className="flex min-h-16 flex-wrap items-center gap-4 border-b border-slate-800 bg-slate-900/95 px-4 py-3">
        <div className="flex min-w-56 items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-lg bg-emerald-500 text-slate-950">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-bold leading-tight">RAG Assistant</h1>
            <p className="text-sm text-slate-400">{category ? meta?.label : "Pick a category to begin"}</p>
          </div>
        </div>
        <div className="hidden h-8 w-px bg-slate-800 md:block" />
        <div className="min-w-[260px] flex-1">
          <CategoryDropdown value={category} onChange={changeCategory} />
        </div>
        <Badge className={cn(category ? `${meta?.bg} text-slate-950` : "bg-slate-800 text-slate-300")}>
          {category ? meta?.shortLabel : "No category"}
        </Badge>
        <Tooltip>
          <TooltipTrigger render={<span />}>
            <Button onClick={() => setUploadOpen(true)} disabled={!category} className="h-11">
              <Upload className="h-4 w-4" />
              Upload PDF
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{category ? "Upload a PDF into this category" : "Select a category first"}</p>
          </TooltipContent>
        </Tooltip>
        <Button onClick={() => setLibraryOpen(true)} variant="outline" className="h-11">
          <FolderOpen className="h-4 w-4" />
          Manage library
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 flex-1 border-r border-slate-800 md:w-1/2">
          <ChatPanel category={category} messages={messages} setMessages={setMessages} sessionId={sessionId} setSessionId={updateSessionId} onSources={setSources} onError={showToast} />
        </div>
        <div className="flex min-h-0 flex-1 md:w-1/2">
          <PDFViewer category={category} sources={sources} onManageLibrary={() => setLibraryOpen(true)} />
        </div>
      </div>
      <UploadModal open={uploadOpen} category={category} onClose={() => setUploadOpen(false)} onUploaded={showToast} />
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 w-[min(92vw,32rem)] -translate-x-1/2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-100 shadow-soft">
          {toast}
        </div>
      )}
    </main>
  );
}
