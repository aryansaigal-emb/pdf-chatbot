import axios from "axios";
import { Category, Citation, PdfSummary, StoredChatMessage } from "@/types";

const api = axios.create({
  // Use the Next.js API routes as a same-origin proxy so browser uploads do not hit CORS issues.
  baseURL: "",
  timeout: 120000,
});

export async function uploadPdf(file: File, category: Category) {
  const data = new FormData();
  data.append("file", file);
  data.append("category", category);
  const response = await api.post("/api/upload", data, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data as { status: string; chunks_indexed: number; pdf_name: string };
}

export async function sendChat(query: string, category: Category, chatHistory: { role: string; content: string }[], sessionId: string) {
  const response = await api.post("/api/chat", {
    query,
    category,
    chat_history: chatHistory.slice(-6),
    session_id: sessionId,
  });
  return response.data as { answer: string; citations: Citation[]; sources_accessed: string[]; session_id?: string };
}

export async function listPdfs(category: Category) {
  const response = await api.get(`/api/pdfs/${category}`);
  return response.data as PdfSummary[];
}

export function pdfOpenUrl(category: Category, pdfName: string) {
  const params = new URLSearchParams({ category, pdf_name: pdfName });
  return `/api/pdf-file?${params.toString()}`;
}

export async function deletePdf(category: Category, pdfName: string) {
  const response = await api.delete("/api/pdf-file", { params: { category, pdf_name: pdfName } });
  return response.data as { status: string; deleted_chunks: number; deleted_file: boolean };
}

export async function loadHistory(sessionId: string) {
  const response = await api.get(`/api/history/${sessionId}`);
  return response.data as StoredChatMessage[];
}
