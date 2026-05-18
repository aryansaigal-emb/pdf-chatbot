export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  sourcesAccessed?: string[];
  timestamp: Date;
}

export interface StoredChatMessage {
  id?: string;
  session_id: string;
  category: Category;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  created_at?: string;
}

export interface Citation {
  pdf_name: string;
  page_number: number;
  pdf_page_number?: number;
  text_preview: string;
  chunk_text: string;
}

export interface PdfSummary {
  pdf_name: string;
  chunk_count: number;
}

export type Category = "civil" | "electrical" | "piping" | "quality" | "instrument_control";

export interface CategoryMeta {
  value: Category;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  border: string;
}
