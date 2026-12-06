export type BlockType =
  | "h1"
  | "h2"
  | "h3"
  | "paragraph"
  | "todo"
  | "bullet"
  | "callout"
  | "code"
  | "quote"
  | "toggle"
  | "table"
  | "image"
  | "divider";

export interface BlockItem {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  language?: string;
  details?: string;
  caption?: string;
  rows?: string[][];
  col_widths?: number[];
  row_heights?: number[];
}

export interface DatabaseTaskItem {
  id: string;
  title: string;
  status: "To Do" | "In Progress" | "Done";
  priority: "High" | "Medium" | "Low";
  due_date: string;
  tag: string;
  notes: string;
}

export interface PageSummary {
  id: number;
  title: string;
  icon: string;
  cover_gradient: string;
  page_type: "note" | "database" | "daily";
  parent_id: number | null;
  tags: string[];
  is_pinned: boolean;
  is_deleted?: boolean;
  deleted_at?: string | null;
  word_count: number;
  created_at: string;
  updated_at: string;
}

export interface RelatedPage {
  id: number;
  title: string;
  icon: string;
  tags: string[];
  similarity: number;
}

export interface PageDetail extends PageSummary {
  blocks: BlockItem[];
  database_items: DatabaseTaskItem[];
  content_text: string;
  backlinks?: PageSummary[];
  outgoing_links?: PageSummary[];
  related_pages?: RelatedPage[];
}

export interface SearchHit {
  page_id: number;
  page_title: string;
  icon: string;
  section: string;
  snippet: string;
  score: number;
}

export interface GraphNode {
  id: string;
  page_id: number;
  title: string;
  icon: string;
  category: string;
  tags: string[];
  degree: number;
  word_count: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  kind: "wikilink" | "semantic";
  weight: number;
}

export interface KnowledgeGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: {
    node_count: number;
    explicit_edges: number;
    semantic_edges: number;
  };
}

export interface RagCitation {
  page_id: number;
  page_title: string;
  icon: string;
  section: string;
  snippet: string;
  score: number;
}

export interface RagResponse {
  question: string;
  mode: string;
  answer: string;
  citations: RagCitation[];
}

export interface FlashcardItem {
  id: number;
  page_id: number | null;
  page_title: string;
  question: string;
  answer: string;
  mastery: number;
  ease_factor?: number;
  interval_days?: number;
  repetitions?: number;
  next_review_at?: string;
  is_due?: boolean;
  created_at: string;
}

export interface AppSettings {
  provider: "local" | "gemini" | "openai";
  model_name: string;
  has_api_key: boolean;
  api_key_masked: string;
}
