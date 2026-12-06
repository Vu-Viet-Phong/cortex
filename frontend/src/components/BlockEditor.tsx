"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  GripVertical,
  Heading1,
  Heading2,
  Image as ImageIcon,
  Link2,
  List,
  ListCollapse,
  MessageSquareQuote,
  Minus,
  Palette,
  PanelRight,
  Pin,
  Plus,
  Sparkles,
  Square,
  Table2,
  Trash2,
  Type,
  Upload,
  Wand2,
} from "lucide-react";
import {
  API_BASE,
  generateFlashcardsFromPage,
  runAiAssist,
  uploadLocalImage,
} from "@/lib/api";
import type { BlockItem, BlockType, PageDetail } from "@/lib/types";

interface BlockEditorProps {
  page: PageDetail;
  allPages: PageDetail[];
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onSave: (
    pageId: number,
    updates: Partial<{
      title: string;
      icon: string;
      cover_gradient: string;
      parent_id: number | null;
      blocks: BlockItem[];
      is_pinned: boolean;
    }>
  ) => Promise<void>;
  onDuplicate: (pageId: number) => void;
  onDelete: (pageId: number) => void;
  onOpenFlashcards?: () => void;
}

const EMOJI_CHOICES = [
  "🧠", "📝", "📡", "📊", "⚡", "🗄️", "📚", "🕸️", "🚀", "💡", "🔥", "🎯", "📅", "📋",
];

const COVER_CHOICES = [
  "from-indigo-500/30 via-purple-500/20 to-rose-400/25",
  "from-sky-500/30 via-indigo-500/25 to-emerald-400/20",
  "from-emerald-500/30 via-teal-500/20 to-sky-400/25",
  "from-amber-500/30 via-orange-500/20 to-rose-500/25",
  "from-fuchsia-500/30 via-violet-500/20 to-indigo-400/25",
];

const CODE_LANGUAGES = ["text", "python", "typescript", "sql", "bash", "json", "markdown"];

const SLASH_COMMANDS: Array<{
  type: BlockType;
  label: string;
  desc: string;
  icon: typeof Type;
}> = [
  { type: "paragraph", label: "Text", desc: "Plain paragraph", icon: Type },
  { type: "h1", label: "Heading 1", desc: "Large section title", icon: Heading1 },
  { type: "h2", label: "Heading 2", desc: "Medium subheading", icon: Heading2 },
  { type: "todo", label: "To-do List", desc: "Trackable task checkbox", icon: CheckSquare },
  { type: "bullet", label: "Bullet List", desc: "Simple bulleted item", icon: List },
  { type: "toggle", label: "Toggle Section", desc: "Collapsible note block", icon: ListCollapse },
  { type: "callout", label: "Callout", desc: "Highlighted note box", icon: Sparkles },
  { type: "table", label: "Table", desc: "Editable grid of cells", icon: Table2 },
  { type: "code", label: "Code Block", desc: "Syntax-labeled snippet", icon: Code2 },
  { type: "quote", label: "Quote", desc: "Emphasized blockquote", icon: MessageSquareQuote },
  { type: "image", label: "Image Embed", desc: "Upload local image or HTTPS URL", icon: ImageIcon },
  { type: "divider", label: "Divider", desc: "Horizontal rule", icon: Minus },
];

function newId(): string {
  return `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function isSafeImageSrc(src: string): boolean {
  if (!src) return false;
  if (src.startsWith("https://")) return true;
  if (src.startsWith(`${API_BASE}/api/uploads/`)) return true;
  if (src.startsWith("http://127.0.0.1:8000/api/uploads/") || src.startsWith("http://localhost:8000/api/uploads/")) {
    return true;
  }
  return false;
}

export function BlockEditor({
  page,
  allPages,
  inspectorOpen,
  onToggleInspector,
  onSave,
  onDuplicate,
  onDelete,
  onOpenFlashcards,
}: BlockEditorProps) {
  const [title, setTitle] = useState(page.title);
  const [icon, setIcon] = useState(page.icon);
  const [blocks, setBlocks] = useState<BlockItem[]>(
    page.blocks.length > 0
      ? page.blocks
      : [{ id: newId(), type: "paragraph", content: "" }]
  );
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [slashIdx, setSlashIdx] = useState<number | null>(null);
  const [wikiIdx, setWikiIdx] = useState<number | null>(null);
  const [wikiQuery, setWikiQuery] = useState("");
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [openToggles, setOpenToggles] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingState, setSavingState] = useState<"saved" | "saving">("saved");
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRefs = useRef<Record<string, HTMLTextAreaElement | HTMLInputElement | null>>({});

  useEffect(() => {
    setTitle(page.title);
    setIcon(page.icon);
    setBlocks(
      page.blocks.length > 0
        ? page.blocks
        : [{ id: newId(), type: "paragraph", content: "" }]
    );
    setSlashIdx(null);
    setWikiIdx(null);
    setEmojiOpen(false);
    setCoverOpen(false);
  }, [page.id, page.blocks.length]);

  const scheduleSave = (
    nextTitle: string,
    nextIcon: string,
    nextBlocks: BlockItem[]
  ) => {
    setSavingState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await onSave(page.id, {
        title: nextTitle,
        icon: nextIcon,
        blocks: nextBlocks,
      });
      setSavingState("saved");
    }, 450);
  };

  const updateBlock = (idx: number, patch: Partial<BlockItem>) => {
    const next = blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    setBlocks(next);
    scheduleSave(title, icon, next);
  };

  const handleContentChange = (idx: number, val: string) => {
    if (val === "/") {
      setSlashIdx(idx);
    } else if (slashIdx === idx && !val.startsWith("/")) {
      setSlashIdx(null);
    }

    const wikiMatch = val.match(/\[\[([^\[\]]*)$/);
    if (wikiMatch) {
      setWikiIdx(idx);
      setWikiQuery(wikiMatch[1].toLowerCase());
    } else if (wikiIdx === idx) {
      setWikiIdx(null);
    }

    updateBlock(idx, { content: val });
  };

  const wrapFocusedText = (prefix: string, suffix = prefix) => {
    if (focusedIdx === null) return;
    const b = blocks[focusedIdx];
    const el = inputRefs.current[b?.id];
    if (!b || !(el instanceof HTMLTextAreaElement)) return;
    const start = el.selectionStart ?? b.content.length;
    const end = el.selectionEnd ?? b.content.length;
    const selected = b.content.slice(start, end) || "text";
    const nextVal =
      b.content.slice(0, start) + prefix + selected + suffix + b.content.slice(end);
    updateBlock(focusedIdx, { content: nextVal });
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 10);
  };

  const handleImageFileUpload = async (idx: number, file: File) => {
    try {
      const url = await uploadLocalImage(file);
      updateBlock(idx, { content: url, caption: blockCaptionFallback(blocks[idx], file.name) });
      setToast("Uploaded image safely into local vault!");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Image upload failed");
    }
  };

  const blockCaptionFallback = (b: BlockItem | undefined, fname: string) =>
    b?.caption || fname.replace(/\.[^.]+$/, "");

  const insertWikiLink = (idx: number, targetTitle: string) => {
    const cur = blocks[idx]?.content || "";
    const replaced = cur.replace(/\[\[([^\[\]]*)$/, `[[${targetTitle}]]`);
    updateBlock(idx, { content: replaced });
    setWikiIdx(null);
    setTimeout(() => inputRefs.current[blocks[idx].id]?.focus(), 20);
  };

  const applySlashType = (idx: number, type: BlockType) => {
    const cur = blocks[idx];
    const clean = cur.content.startsWith("/") ? cur.content.slice(1) : cur.content;
    const patch: Partial<BlockItem> = {
      type,
      content: type === "divider" ? "" : clean,
      checked: type === "todo" ? false : undefined,
      language: type === "code" ? cur.language || "python" : undefined,
      details: type === "toggle" ? cur.details || "Hidden toggle details..." : undefined,
      rows:
        type === "table"
          ? cur.rows || [
              ["Column 1", "Column 2", "Column 3"],
              ["Item A", "Details", "Status"],
            ]
          : undefined,
    };
    if (type === "toggle") {
      setOpenToggles((p) => ({ ...p, [cur.id]: true }));
    }
    updateBlock(idx, patch);
    setSlashIdx(null);
    setTimeout(() => inputRefs.current[cur.id]?.focus(), 20);
  };

  const addBlockAfter = (idx: number, type: BlockType = "paragraph") => {
    const nb: BlockItem = {
      id: newId(),
      type,
      content: "",
      checked: type === "todo" ? false : undefined,
    };
    const next = [...blocks.slice(0, idx + 1), nb, ...blocks.slice(idx + 1)];
    setBlocks(next);
    scheduleSave(title, icon, next);
    setTimeout(() => inputRefs.current[nb.id]?.focus(), 20);
  };

  const removeBlock = (idx: number) => {
    if (blocks.length <= 1) return;
    const prevId = blocks[Math.max(0, idx - 1)].id;
    const next = blocks.filter((_, i) => i !== idx);
    setBlocks(next);
    scheduleSave(title, icon, next);
    setTimeout(() => inputRefs.current[prevId]?.focus(), 20);
  };

  const handleDropBlock = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const next = [...blocks];
    const [moved] = next.splice(dragIdx, 1);
    next.splice(targetIdx, 0, moved);
    setBlocks(next);
    setDragIdx(null);
    scheduleSave(title, icon, next);
  };

  const handleAiAction = async (
    action: "summarize" | "action_items" | "flashcards" | "polish" | "auto_link"
  ) => {
    const fullText = blocks
      .map((b) => `${b.content} ${b.details || ""}`)
      .filter((s) => s.trim())
      .join("\n");
    if (!fullText.trim()) return;
    setAiBusy(action);
    setToast(null);
    try {
      if (action === "flashcards") {
        const fcRes = await generateFlashcardsFromPage(page.id);
        setToast(`Added ${fcRes.created.length} flashcards to Study Deck (${fcRes.mode})!`);
        return;
      }

      const res = await runAiAssist({
        action,
        text: fullText,
        page_id: page.id,
      });
      if (action === "auto_link") {
        const updatedLines = res.result.split("\n");
        let ptr = 0;
        const nextBlocks = blocks.map((b) => {
          if (!b.content.trim() || ptr >= updatedLines.length) return b;
          return { ...b, content: updatedLines[ptr++] };
        });
        setBlocks(nextBlocks);
        await onSave(page.id, { title, icon, blocks: nextBlocks });
        setToast(
          res.linked_titles?.length
            ? `Linked ${res.linked_titles.length} pages automatically!`
            : "No unlinked matching page titles found."
        );
      } else {
        const aiBlock: BlockItem = {
          id: newId(),
          type: "callout",
          content: `AI ${action.replace("_", " ").toUpperCase()} (${res.mode}):\n${res.result}`,
        };
        const nextBlocks = [...blocks, aiBlock];
        setBlocks(nextBlocks);
        await onSave(page.id, { title, icon, blocks: nextBlocks });
      }
    } finally {
      setAiBusy(null);
    }
  };

  const exportMarkdown = () => {
    const md = `# ${icon} ${title}\n\n${page.content_text}`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "note"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wikiCandidates = allPages
    .filter((p) => p.id !== page.id && p.title.toLowerCase().includes(wikiQuery))
    .slice(0, 6);
  const parentCandidates = allPages.filter((p) => p.id !== page.id);

  return (
    <div className="glass-panel flex-1 overflow-y-auto flex flex-col">
      {/* Cover Banner + Actions */}
      <div
        className={`relative h-20 w-full rounded-t-[20px] bg-gradient-to-r ${page.cover_gradient} border-b border-white/10 px-6 flex items-center justify-end gap-2 shrink-0`}
      >
        <select
          value={page.parent_id ?? ""}
          onChange={(e) =>
            onSave(page.id, {
              parent_id: e.target.value ? Number(e.target.value) : null,
            })
          }
          title="Move under parent page"
          className="hidden sm:block rounded-full bg-slate-950/55 border border-white/15 px-2.5 py-1 text-[11px] text-slate-200 max-w-[140px]"
        >
          <option value="" className="bg-slate-900">
            Root Workspace
          </option>
          {parentCandidates.map((p) => (
            <option key={p.id} value={p.id} className="bg-slate-900">
              ↳ {p.title}
            </option>
          ))}
        </select>

        <span className="text-[11px] rounded-full bg-slate-950/55 border border-white/15 px-3 py-1 text-slate-200">
          {savingState === "saving" ? "Saving..." : "Saved locally"}
        </span>

        <button
          onClick={() => setCoverOpen((o) => !o)}
          title="Change Cover Gradient"
          className="p-2 rounded-full bg-slate-950/55 border border-white/15 text-slate-200 hover:bg-slate-950/75 cursor-pointer"
        >
          <Palette className="w-3.5 h-3.5" />
        </button>

        {coverOpen && (
          <div className="popover-solid absolute top-16 right-28 z-50 p-2 flex items-center gap-2">
            {COVER_CHOICES.map((grad) => (
              <button
                key={grad}
                onClick={() => {
                  setCoverOpen(false);
                  onSave(page.id, { cover_gradient: grad });
                }}
                className={`w-7 h-7 rounded-full bg-gradient-to-r ${grad} border border-white/40 cursor-pointer hover:scale-110 transition`}
              />
            ))}
          </div>
        )}

        <button
          onClick={() => onSave(page.id, { is_pinned: !page.is_pinned })}
          title={page.is_pinned ? "Unpin page" : "Pin page"}
          className={`p-2 rounded-full border transition cursor-pointer ${
            page.is_pinned
              ? "bg-amber-400/25 border-amber-300/45 text-amber-200"
              : "bg-slate-950/55 border-white/15 text-slate-200 hover:bg-slate-950/75"
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDuplicate(page.id)}
          title="Duplicate Page"
          className="p-2 rounded-full bg-slate-950/55 border border-white/15 text-slate-200 hover:bg-slate-950/75 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={exportMarkdown}
          title="Export Markdown"
          className="p-2 rounded-full bg-slate-950/55 border border-white/15 text-slate-200 hover:bg-slate-950/75 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onToggleInspector}
          title="Toggle Right Inspector & AI Copilot"
          className={`p-2 rounded-full border transition cursor-pointer ${
            inspectorOpen
              ? "bg-white/90 text-slate-900 border-white"
              : "bg-slate-950/55 border-white/15 text-slate-200 hover:bg-slate-950/75"
          }`}
        >
          <PanelRight className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDelete(page.id)}
          title="Move Page to Trash"
          className="p-2 rounded-full bg-slate-950/55 border border-white/15 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Editor Canvas */}
      <div className="max-w-3xl w-full mx-auto px-6 sm:px-10 py-6 space-y-5 flex-1 pb-40">
        {/* Icon + Title */}
        <div className="flex items-start gap-3 relative">
          <button
            onClick={() => setEmojiOpen((o) => !o)}
            className="text-4xl hover:scale-110 transition cursor-pointer select-none"
            title="Change icon"
          >
            {icon}
          </button>

          {emojiOpen && (
            <div className="popover-solid absolute top-12 left-0 z-40 p-2.5 grid grid-cols-7 gap-1.5">
              {EMOJI_CHOICES.map((em) => (
                <button
                  key={em}
                  onClick={() => {
                    setIcon(em);
                    setEmojiOpen(false);
                    scheduleSave(title, em, blocks);
                  }}
                  className="text-xl p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleSave(e.target.value, icon, blocks);
            }}
            placeholder="Untitled Note"
            className="w-full bg-transparent text-3xl font-bold text-white focus:outline-none placeholder:text-slate-500"
          />
        </div>

        {/* Tags, Inline Formatting Bar & AI Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {page.tags.map((t) => (
              <span
                key={t}
                className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] text-sky-200"
              >
                #{t}
              </span>
            ))}
            <div className="flex items-center gap-1 pl-1 text-[11px] text-slate-300">
              <button
                type="button"
                onClick={() => wrapFocusedText("**")}
                title="Bold selection"
                className="rounded bg-white/10 hover:bg-white/20 px-1.5 py-0.5 font-bold cursor-pointer"
              >
                B
              </button>
              <button
                type="button"
                onClick={() => wrapFocusedText("*")}
                title="Italic selection"
                className="rounded bg-white/10 hover:bg-white/20 px-1.5 py-0.5 italic cursor-pointer"
              >
                I
              </button>
              <button
                type="button"
                onClick={() => wrapFocusedText("`")}
                title="Inline code"
                className="rounded bg-white/10 hover:bg-white/20 px-1.5 py-0.5 font-mono cursor-pointer"
              >
                {`</>`}
              </button>
              <button
                type="button"
                onClick={() => wrapFocusedText("[[", "]]")}
                title="Wrap as WikiLink"
                className="rounded bg-white/10 hover:bg-white/20 px-1.5 py-0.5 cursor-pointer"
              >
                [[Link]]
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "summarize", label: "Summarize" },
              { id: "action_items", label: "Extract Tasks" },
              { id: "flashcards", label: "+ Study Cards" },
              { id: "auto_link", label: "Auto-Link [[]]" },
            ].map((act) => (
              <button
                key={act.id}
                disabled={aiBusy !== null}
                onClick={() =>
                  handleAiAction(
                    act.id as
                      | "summarize"
                      | "action_items"
                      | "flashcards"
                      | "auto_link"
                  )
                }
                className="inline-flex items-center gap-1 rounded-full bg-slate-950/55 border border-white/20 hover:border-sky-300/60 px-2.5 py-1 text-[11px] text-slate-100 cursor-pointer disabled:opacity-50 transition"
              >
                <Wand2 className="w-3 h-3 text-sky-300" />
                {aiBusy === act.id ? "Working..." : act.label}
              </button>
            ))}
          </div>
        </div>

        {toast && (
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300/35 px-4 py-2 text-xs text-emerald-100 flex items-center justify-between">
            <span>{toast}</span>
            {onOpenFlashcards && toast.includes("flashcards") && (
              <button
                onClick={onOpenFlashcards}
                className="underline font-semibold cursor-pointer"
              >
                Open Study Mode →
              </button>
            )}
          </div>
        )}

        {/* Interactive Drag-and-Drop Blocks */}
        <div className="space-y-1.5">
          {blocks.map((block, idx) => {
            const flipUp = idx >= blocks.length - 2 && blocks.length >= 4;
            const toggleOpen = openToggles[block.id] ?? true;

            return (
              <div
                key={block.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropBlock(idx)}
                className={`group relative flex items-start gap-1.5 rounded-xl transition ${
                  dragIdx === idx ? "opacity-50" : ""
                }`}
              >
                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 pt-1.5 shrink-0 transition">
                  <span
                    title="Drag to reorder block"
                    className="p-0.5 rounded hover:bg-white/15 text-slate-400 hover:text-white cursor-grab active:cursor-grabbing"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </span>
                  <button
                    type="button"
                    onClick={() => addBlockAfter(idx, "paragraph")}
                    title="Add block below"
                    className="p-0.5 rounded hover:bg-white/15 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-w-0 relative">
                  {block.type === "divider" ? (
                    <div className="py-3 flex items-center gap-2">
                      <hr className="flex-1 border-white/20" />
                      <button
                        onClick={() => removeBlock(idx)}
                        className="opacity-0 group-hover:opacity-100 text-[10px] text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        remove
                      </button>
                    </div>
                  ) : block.type === "table" ? (
                    <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-3 space-y-2 overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <tbody>
                          {(block.rows || [["Col 1", "Col 2"]]).map((row, rIdx) => (
                            <tr key={rIdx} className={rIdx === 0 ? "bg-white/10 font-semibold" : "border-t border-white/10"}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="p-1.5 border-r border-white/10 last:border-r-0">
                                  <input
                                    value={cell}
                                    onChange={(e) => {
                                      const nextRows = (block.rows || []).map((r, ri) =>
                                        ri === rIdx
                                          ? r.map((c, ci) => (ci === cIdx ? e.target.value : c))
                                          : r
                                      );
                                      updateBlock(idx, { rows: nextRows });
                                    }}
                                    className="w-full bg-transparent text-slate-100 focus:outline-none"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex items-center gap-2 text-[11px] text-slate-300">
                        <button
                          type="button"
                          onClick={() => {
                            const cols = block.rows?.[0]?.length || 3;
                            const nextRows = [...(block.rows || []), Array(cols).fill("")];
                            updateBlock(idx, { rows: nextRows });
                          }}
                          className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-0.5 cursor-pointer"
                        >
                          + Row
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextRows = (block.rows || [["Col 1"]]).map((r, ri) => [
                              ...r,
                              ri === 0 ? `Col ${r.length + 1}` : "",
                            ]);
                            updateBlock(idx, { rows: nextRows });
                          }}
                          className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-0.5 cursor-pointer"
                        >
                          + Column
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBlock(idx)}
                          className="ml-auto text-rose-300 hover:underline cursor-pointer"
                        >
                          Delete Table
                        </button>
                      </div>
                    </div>
                  ) : block.type === "toggle" ? (
                    <div className="rounded-2xl bg-slate-950/35 border border-white/15 p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenToggles((p) => ({ ...p, [block.id]: !toggleOpen }))
                          }
                          className="p-0.5 rounded hover:bg-white/15 text-sky-300 cursor-pointer"
                        >
                          {toggleOpen ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                        <input
                          ref={(el) => {
                            inputRefs.current[block.id] = el;
                          }}
                          value={block.content}
                          onChange={(e) => handleContentChange(idx, e.target.value)}
                          placeholder="Toggle heading..."
                          className="flex-1 bg-transparent text-sm font-semibold text-white focus:outline-none"
                        />
                      </div>
                      {toggleOpen && (
                        <textarea
                          rows={Math.max(2, (block.details || "").split("\n").length)}
                          value={block.details || ""}
                          onChange={(e) => updateBlock(idx, { details: e.target.value })}
                          placeholder="Collapsible toggle body..."
                          className="w-full resize-none bg-transparent pl-6 text-xs text-slate-200 focus:outline-none leading-relaxed"
                        />
                      )}
                    </div>
                  ) : block.type === "image" ? (
                    <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          ref={(el) => {
                            inputRefs.current[block.id] = el;
                          }}
                          value={block.content}
                          onChange={(e) => updateBlock(idx, { content: e.target.value })}
                          placeholder="Upload image or paste HTTPS URL..."
                          className="flex-1 bg-transparent text-xs text-sky-200 focus:outline-none"
                        />
                        <label className="btn-pill-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] cursor-pointer shrink-0">
                          <Upload className="w-3 h-3" /> Upload
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/gif,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleImageFileUpload(idx, f);
                            }}
                          />
                        </label>
                      </div>
                      {isSafeImageSrc(block.content) ? (
                        <img
                          src={block.content}
                          alt={block.caption || "Embedded image"}
                          referrerPolicy="no-referrer"
                          className="max-h-64 rounded-xl object-contain border border-white/10"
                        />
                      ) : block.content.trim() ? (
                        <div className="text-[11px] text-amber-300">
                          Only local uploaded images or HTTPS URLs are rendered for security.
                        </div>
                      ) : null}
                      <input
                        value={block.caption || ""}
                        onChange={(e) => updateBlock(idx, { caption: e.target.value })}
                        placeholder="Optional image caption..."
                        className="w-full bg-transparent text-[11px] text-slate-400 focus:outline-none"
                      />
                    </div>
                  ) : block.type === "code" ? (
                    <div className="rounded-2xl bg-slate-950/85 border border-white/15 p-3 space-y-2 font-mono">
                      <div className="flex items-center justify-between text-[11px] border-b border-white/10 pb-1.5">
                        <select
                          value={block.language || "python"}
                          onChange={(e) => updateBlock(idx, { language: e.target.value })}
                          className="rounded bg-white/10 px-2 py-0.5 text-sky-200 focus:outline-none"
                        >
                          {CODE_LANGUAGES.map((lang) => (
                            <option key={lang} value={lang} className="bg-slate-900">
                              {lang}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(block.content);
                            setCopiedId(block.id);
                            setTimeout(() => setCopiedId(null), 1200);
                          }}
                          className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                        >
                          {copiedId === block.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>
                      <textarea
                        ref={(el) => {
                          inputRefs.current[block.id] = el;
                        }}
                        rows={Math.max(2, block.content.split("\n").length)}
                        value={block.content}
                        onFocus={() => setFocusedIdx(idx)}
                        onChange={(e) => handleContentChange(idx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setSlashIdx(null);
                            setWikiIdx(null);
                          }
                        }}
                        placeholder="// Code snippet..."
                        className="w-full resize-none bg-transparent text-xs text-emerald-200 focus:outline-none leading-relaxed"
                      />
                    </div>
                  ) : (
                    <div
                      className={`flex items-start gap-2.5 ${
                        block.type === "callout"
                          ? "rounded-2xl bg-sky-500/15 border border-sky-300/30 p-3.5"
                          : block.type === "quote"
                          ? "border-l-2 border-amber-300/70 pl-3.5 italic text-slate-200"
                          : ""
                      }`}
                    >
                      {block.type === "todo" && (
                        <button
                          type="button"
                          onClick={() => updateBlock(idx, { checked: !block.checked })}
                          className="mt-1 text-sky-300 cursor-pointer"
                        >
                          {block.checked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                      )}

                      {block.type === "bullet" && (
                        <span className="mt-2 h-1.5 w-1.5 rounded-full bg-sky-300 shrink-0" />
                      )}

                      <textarea
                        ref={(el) => {
                          inputRefs.current[block.id] = el;
                        }}
                        rows={
                          block.type === "callout"
                            ? Math.max(2, block.content.split("\n").length)
                            : Math.max(1, Math.ceil((block.content.length + 1) / 74))
                        }
                        value={block.content}
                        onFocus={() => setFocusedIdx(idx)}
                        onPaste={async (e) => {
                          const items = Array.from(e.clipboardData?.items || []);
                          const imgItem = items.find((it) => it.type.startsWith("image/"));
                          if (imgItem) {
                            const f = imgItem.getAsFile();
                            if (f) {
                              e.preventDefault();
                              const url = await uploadLocalImage(f);
                              const nb: BlockItem = {
                                id: newId(),
                                type: "image",
                                content: url,
                                caption: "Pasted image",
                              };
                              const next = [...blocks.slice(0, idx + 1), nb, ...blocks.slice(idx + 1)];
                              setBlocks(next);
                              scheduleSave(title, icon, next);
                            }
                          }
                        }}
                        onChange={(e) => handleContentChange(idx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setSlashIdx(null);
                            setWikiIdx(null);
                            setEmojiOpen(false);
                            setCoverOpen(false);
                            return;
                          }
                          if (
                            e.key === "Enter" &&
                            !e.shiftKey &&
                            block.type !== "callout"
                          ) {
                            e.preventDefault();
                            if (slashIdx === idx) {
                              applySlashType(idx, "paragraph");
                            } else {
                              const nextType: BlockType =
                                block.type === "todo" || block.type === "bullet"
                                  ? block.type
                                  : "paragraph";
                              addBlockAfter(idx, nextType);
                            }
                          } else if (
                            e.key === "Backspace" &&
                            block.content === "" &&
                            blocks.length > 1
                          ) {
                            e.preventDefault();
                            removeBlock(idx);
                          }
                        }}
                        placeholder={
                          idx === 0
                            ? "Type '/' for Slash Commands, '[[' to link notes, or Ctrl+V to paste images..."
                            : "Type '/' for blocks or '[[' to link..."
                        }
                        className={`w-full resize-none bg-transparent focus:outline-none leading-relaxed ${
                          block.type === "h1"
                            ? "text-2xl font-bold text-white"
                            : block.type === "h2"
                            ? "text-xl font-semibold text-white pt-2"
                            : block.type === "h3"
                            ? "text-lg font-semibold text-slate-100 pt-1"
                            : block.type === "todo" && block.checked
                            ? "text-sm text-slate-400 line-through"
                            : "text-sm text-slate-100 placeholder:text-slate-500"
                        }`}
                      />
                    </div>
                  )}

                  {/* Opaque Slash Command Menu */}
                  {slashIdx === idx && (
                    <div
                      className={`popover-solid absolute left-0 z-50 w-72 p-2 max-h-72 overflow-y-auto space-y-0.5 ${
                        flipUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
                      }`}
                    >
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Turn block into
                      </div>
                      {SLASH_COMMANDS.map((cmd) => {
                        const Icon = cmd.icon;
                        return (
                          <button
                            key={cmd.type}
                            type="button"
                            onClick={() => applySlashType(idx, cmd.type)}
                            className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs hover:bg-white/15 text-slate-100 cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                            <div>
                              <div className="font-medium text-white">{cmd.label}</div>
                              <div className="text-[10px] text-slate-400">{cmd.desc}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Opaque [[WikiLink]] Autocomplete Menu */}
                  {wikiIdx === idx && wikiCandidates.length > 0 && (
                    <div
                      className={`popover-solid absolute left-0 z-50 w-72 p-2 space-y-0.5 ${
                        flipUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
                      }`}
                    >
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Link2 className="w-3 h-3" /> Link to existing note
                      </div>
                      {wikiCandidates.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => insertWikiLink(idx, cand.title)}
                          className="w-full flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs hover:bg-white/15 text-slate-100 cursor-pointer"
                        >
                          <span>{cand.icon}</span>
                          <span className="truncate font-medium text-white">
                            {cand.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={() => addBlockAfter(blocks.length - 1, "paragraph")}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 pt-2 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add block
        </button>
      </div>
    </div>
  );
}
