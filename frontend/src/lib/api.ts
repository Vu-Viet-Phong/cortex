import type {
  AppSettings,
  BlockItem,
  KnowledgeGraphData,
  PageDetail,
  RagResponse,
  SearchHit,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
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

export async function fetchPage(pageId: number): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>(`/api/pages/${pageId}`);
  return data.page;
}

export async function createPage(body: {
  title?: string;
  icon?: string;
  parent_id?: number | null;
  blocks?: BlockItem[];
  tags?: string[];
}): Promise<PageDetail> {
  const data = await request<{ page: PageDetail }>("/api/pages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return data.page;
}

export async function updatePage(
  pageId: number,
  body: Partial<{
    title: string;
    icon: string;
    parent_id: number | null;
    blocks: BlockItem[];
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

export async function deletePage(pageId: number): Promise<void> {
  await request<{ deleted: boolean }>(`/api/pages/${pageId}`, {
    method: "DELETE",
  });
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
