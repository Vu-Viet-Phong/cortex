import type {
  AppSettings,
  BlockItem,
  DatabaseTaskItem,
  FlashcardItem,
  KnowledgeGraphData,
  PageDetail,
  PageSummary,
  RagCitation,
  RagResponse,
  SearchHit,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

function authHeaders(extra?: HeadersInit): HeadersInit {
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem("cortex_api_token") || ""
      : "";
  const base: Record<string, string> = {};
  if (token) base["X-Cortex-Token"] = token;
  if (extra && !Array.isArray(extra) && !(extra instanceof Headers)) {
    return { ...base, ...extra };
  }
  return base;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: authHeaders(init?.headers),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(txt || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchPages(): Promise<PageDetail[]> {
  const data = await request<{ pages: PageDetail[] }>("/api/pages");
  return data.pages;
}

export async function fetchTrash(): Promise<PageSummary[]> {
  const data = await request<{ pages: PageSummary[] }>("/api/trash");
  return data.pages;
}

export async function fetchPage(pageId: number): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>(`/api/pages/${pageId}`);
  return data.page;
}

export async function createPage(body: {
  title?: string;
  icon?: string;
  page_type?: "note" | "database" | "daily";
  parent_id?: number | null;
  blocks?: BlockItem[];
  database_items?: DatabaseTaskItem[];
  tags?: string[];
  cover_gradient?: string;
}): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>("/api/pages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return data.page;
}

export async function openDailyNote(date?: string): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>("/api/pages/daily", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(date ? { date } : {}),
  });
  return data.page;
}

export async function updatePage(
  pageId: number,
  body: Partial<{
    title: string;
    icon: string;
    cover_gradient: string;
    page_type: "note" | "database" | "daily";
    parent_id: number | null;
    blocks: BlockItem[];
    database_items: DatabaseTaskItem[];
    tags: string[];
    is_pinned: boolean;
  }>
): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>(`/api/pages/${pageId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return data.page;
}

export async function duplicatePage(pageId: number): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>(
    `/api/pages/${pageId}/duplicate`,
    { method: "POST" }
  );
  return data.page;
}

export async function restorePage(pageId: number): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>(
    `/api/pages/${pageId}/restore`,
    { method: "POST" }
  );
  return data.page;
}

export async function deletePage(
  pageId: number,
  permanent = false
): Promise<void> {
  await request<{ deleted: boolean }>(
    `/api/pages/${pageId}?permanent=${permanent ? "true" : "false"}`,
    { method: "DELETE" }
  );
}

export async function searchNotes(q: string): Promise<SearchHit[]> {
  const data = await request<{ results: SearchHit[] }>(
    `/api/search?q=${encodeURIComponent(q)}`
  );
  return data.results;
}

export async function fetchGraph(
  semanticThreshold = 0.22
): Promise<KnowledgeGraphData> {
  return request<KnowledgeGraphData>(
    `/api/graph?semantic_threshold=${semanticThreshold}`
  );
}

export async function askCortexRag(
  question: string,
  topK = 4
): Promise<RagResponse> {
  return request<RagResponse>("/api/rag/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, top_k: topK }),
  });
}

export async function streamCortexRag(
  question: string,
  topK: number,
  handlers: {
    onCitations: (citations: RagCitation[], mode: string) => void;
    onChunk: (delta: string) => void;
    onDone: (mode: string) => void;
  }
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/rag/ask/stream`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ question, top_k: topK }),
    cache: "no-store",
  });
  if (!res.ok || !res.body) {
    const txt = await res.text();
    throw new Error(txt || `HTTP ${res.status}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";
    for (const evt of events) {
      const line = evt
        .split("\n")
        .find((l) => l.startsWith("data: "));
      if (!line) continue;
      const payload = JSON.parse(line.slice(6)) as {
        type: "citations" | "chunk" | "done";
        citations?: RagCitation[];
        mode?: string;
        delta?: string;
      };
      if (payload.type === "citations") {
        handlers.onCitations(payload.citations || [], payload.mode || "local");
      } else if (payload.type === "chunk" && payload.delta) {
        handlers.onChunk(payload.delta);
      } else if (payload.type === "done") {
        handlers.onDone(payload.mode || "local");
      }
    }
  }
}

export async function runAiAssist(body: {
  action: "summarize" | "action_items" | "flashcards" | "polish" | "auto_link";
  text: string;
  page_id?: number;
}): Promise<{
  action: string;
  mode: string;
  result: string;
  linked_titles?: string[];
}> {
  return request("/api/ai/assist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function fetchFlashcards(): Promise<FlashcardItem[]> {
  const data = await request<{ cards: FlashcardItem[] }>("/api/flashcards");
  return data.cards;
}

export async function createFlashcard(body: {
  question: string;
  answer: string;
  page_id?: number | null;
  page_title?: string;
}): Promise<FlashcardItem> {
  const data = await request<{ card: FlashcardItem }>("/api/flashcards", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return data.card;
}

export async function generateFlashcardsFromPage(
  pageId: number
): Promise<{ created: FlashcardItem[]; mode: string }> {
  return request(`/api/flashcards/generate/${pageId}`, { method: "POST" });
}

export async function reviewFlashcard(
  cardId: number,
  rating: "again" | "hard" | "good" | "easy"
): Promise<FlashcardItem> {
  const data = await request<{ card: FlashcardItem }>(
    `/api/flashcards/${cardId}/review`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating }),
    }
  );
  return data.card;
}

export async function deleteFlashcard(cardId: number): Promise<void> {
  await request(`/api/flashcards/${cardId}`, { method: "DELETE" });
}

export async function importTextNote(body: {
  title: string;
  raw_text: string;
  icon?: string;
  parent_id?: number | null;
}): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>("/api/import/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return data.page;
}

export async function importFileNote(
  file: File,
  parentId?: number | null
): Promise<PageDetail> {
  const form = new FormData();
  form.append("file", file);
  if (parentId) form.append("parent_id", String(parentId));
  const data = await request<{ page: PageDetail }>("/api/import/file", {
    method: "POST",
    body: form,
  });
  return data.page;
}

export async function uploadLocalImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const data = await request<{ url: string }>("/api/uploads/image", {
    method: "POST",
    body: form,
  });
  return `${API_BASE}${data.url}`;
}

export async function downloadVaultBackup(): Promise<void> {
  const res = await fetch(`${API_BASE}/api/export/vault`, {
    headers: authHeaders(),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to export vault archive");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cortex-vault-${new Date().toISOString().slice(0, 10)}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function fetchSettings(): Promise<AppSettings> {
  return request<AppSettings>("/api/settings");
}

export async function saveSettings(body: {
  provider: "local" | "gemini" | "openai";
  model_name: string;
  api_key?: string;
}): Promise<AppSettings> {
  return request<AppSettings>("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
