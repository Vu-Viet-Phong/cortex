"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  CheckSquare,
  Code2,
  Download,
  Heading1,
  Heading2,
  Link2,
  List,
  MessageSquareQuote,
  Minus,
  Pin,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Type,
  Wand2,
} from "lucide-react";
import { runAiAssist } from "@/lib/api";
import type { BlockItem, BlockType, PageDetail } from "@/lib/types";

interface BlockEditorProps {
  page: PageDetail;
  allPages: PageDetail[];
  onSave: (
    pageId: number,
    updates: Partial<{
      title: string;
      icon: string;
      blocks: BlockItem[];
      is_pinned: boolean;
    }>
  ) => Promise<void>;
  onDelete: (pageId: number) => void;
  onSelectPage: (pageId: number) => void;
}

const EMOJI_CHOICES = [
  "🧠",
  "📝",
  "📡",
  "📊",
  "⚡",
  "🗄️",
  "📚",
  "🕸️",
  "🚀",
  "💡",
  "🔥",
  "🎯",
];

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
  { type: "callout", label: "Callout", desc: "Highlighted note box", icon: Sparkles },
  { type: "code", label: "Code Block", desc: "Monospace code snippet", icon: Code2 },
  { type: "quote", label: "Quote", desc: "Emphasized blockquote", icon: MessageSquareQuote },
  { type: "divider", label: "Divider", desc: "Horizontal rule", icon: Minus },
];

function newId(): string {
  return `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function BlockEditor({
  page,
  allPages,
  onSave,
  onDelete,
  onSelectPage,
}: BlockEditorProps) {
  const [title, setTitle] = useState(page.title);
  const [icon, setIcon] = useState(page.icon);
  const [blocks, setBlocks] = useState<BlockItem[]>(
    page.blocks.length > 0
      ? page.blocks
      : [{ id: newId(), type: "paragraph", content: "" }]
  );
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [slashIdx, setSlashIdx] = useState<number | null>(null);
  const [wikiIdx, setWikiIdx] = useState<number | null>(null);
  const [wikiQuery, setWikiQuery] = useState("");
  const [savingState, setSavingState] = useState<"saved" | "saving">("saved");
  const [aiBusy, setAiBusy] = useState<string | null>(null);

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
  }, [page.id]);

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

    // Detect trailing [[query for WikiLink autocomplete
    const wikiMatch = val.match(/\[\[([^\[\]]*)$/);
    if (wikiMatch) {
      setWikiIdx(idx);
      setWikiQuery(wikiMatch[1].toLowerCase());
    } else if (wikiIdx === idx) {
      setWikiIdx(null);
    }

    updateBlock(idx, { content: val });
  };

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
    updateBlock(idx, {
      type,
      content: type === "divider" ? "" : clean,
      checked: type === "todo" ? false : undefined,
    });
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

  const handleAiAction = async (
    action: "summarize" | "action_items" | "flashcards" | "polish" | "auto_link"
  ) => {
    const fullText = blocks
      .map((b) => b.content)
      .filter(Boolean)
      .join("\n");
    if (!fullText.trim()) return;
    setAiBusy(action);
    try {
      const res = await runAiAssist({
        action,
        text: fullText,
        page_id: page.id,
      });
      if (action === "auto_link") {
        // Apply auto-linked text back across paragraph/bullet/todo blocks
        const updatedLines = res.result.split("\n");
        let ptr = 0;
        const nextBlocks = blocks.map((b) => {
          if (!b.content.trim() || ptr >= updatedLines.length) return b;
          const nextContent = updatedLines[ptr++];
          return { ...b, content: nextContent };
        });
        setBlocks(nextBlocks);
        await onSave(page.id, { title, icon, blocks: nextBlocks });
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
    .filter(
      (p) =>
        p.id !== page.id &&
        p.title.toLowerCase().includes(wikiQuery)
    )
    .slice(0, 6);

  return (
    <div className="glass-panel flex-1 overflow-y-auto flex flex-col">
      {/* Cover Banner */}
      <div
        className={`h-24 w-full rounded-t-[20px] bg-gradient-to-r ${page.cover_gradient} border-b border-white/10 px-8 flex items-center justify-end gap-2`}
      >
        <span className="text-[11px] rounded-full bg-slate-950/45 border border-white/15 px-3 py-1 text-slate-200">
          {savingState === "saving" ? "Saving..." : "Saved locally"}
        </span>
        <button
          onClick={() => onSave(page.id, { is_pinned: !page.is_pinned })}
          title={page.is_pinned ? "Unpin page" : "Pin page"}
          className={`p-2 rounded-full border transition cursor-pointer ${
            page.is_pinned
              ? "bg-amber-400/25 border-amber-300/45 text-amber-200"
              : "bg-slate-950/45 border-white/15 text-slate-200 hover:bg-slate-950/70"
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={exportMarkdown}
          title="Export Markdown"
          className="p-2 rounded-full bg-slate-950/45 border border-white/15 text-slate-200 hover:bg-slate-950/70 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDelete(page.id)}
          title="Delete Page"
          className="p-2 rounded-full bg-slate-950/45 border border-white/15 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Editor Body */}
      <div className="max-w-3xl w-full mx-auto px-6 sm:px-10 py-6 space-y-5 flex-1">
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
            <div className="absolute top-12 left-0 z-30 glass-panel p-2.5 grid grid-cols-6 gap-1.5 shadow-xl">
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

        {/* Tags & Inline AI Bar */}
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
            {page.tags.length === 0 && (
              <span className="text-[11px] text-slate-400">
                Tip: add #tags anywhere in blocks
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "summarize", label: "Summarize" },
              { id: "action_items", label: "Tasks" },
              { id: "flashcards", label: "Flashcards" },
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
                className="inline-flex items-center gap-1 rounded-full bg-slate-950/45 border border-white/20 hover:border-sky-300/50 px-2.5 py-1 text-[11px] text-slate-100 cursor-pointer disabled:opacity-50 transition"
              >
                <Wand2 className="w-3 h-3 text-sky-300" />
                {aiBusy === act.id ? "Working..." : act.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Blocks */}
        <div className="space-y-1.5">
          {blocks.map((block, idx) => (
            <div key={block.id} className="group relative flex items-start gap-2">
              {/* Block Gutter Controls */}
              <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 pt-1.5 shrink-0 transition">
                <button
                  type="button"
                  onClick={() => addBlockAfter(idx, "paragraph")}
                  title="Add block below"
                  className="p-0.5 rounded hover:bg-white/15 text-slate-400 hover:text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Block Renderer */}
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
                ) : (
                  <div
                    className={`flex items-start gap-2.5 ${
                      block.type === "callout"
                        ? "rounded-2xl bg-sky-500/15 border border-sky-300/30 p-3.5"
                        : block.type === "code"
                        ? "rounded-2xl bg-slate-950/75 border border-white/15 p-3 font-mono"
                        : block.type === "quote"
                        ? "border-l-2 border-amber-300/70 pl-3.5 italic text-slate-200"
                        : ""
                    }`}
                  >
                    {block.type === "todo" && (
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(idx, { checked: !block.checked })
                        }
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
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-sky-300 shrink-0" />
                    )}

                    <textarea
                      ref={(el) => {
                        inputRefs.current[block.id] = el;
                      }}
                      rows={
                        block.type === "code" || block.type === "callout"
                          ? Math.max(2, block.content.split("\n").length)
                          : Math.max(1, Math.ceil((block.content.length + 1) / 76))
                      }
                      value={block.content}
                      onChange={(e) => handleContentChange(idx, e.target.value)}
                      onKeyDown={(e) => {
                        if (
                          e.key === "Enter" &&
                          !e.shiftKey &&
                          block.type !== "code" &&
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
                          ? "Start typing or press '/' for commands, '[[' to link notes..."
                          : "Type '/' for blocks or '[[' to link..."
                      }
                      className={`w-full resize-none bg-transparent focus:outline-none leading-relaxed ${
                        block.type === "h1"
                          ? "text-2xl font-bold text-white"
                          : block.type === "h2"
                          ? "text-xl font-semibold text-white pt-2"
                          : block.type === "h3"
                          ? "text-lg font-semibold text-slate-100 pt-1"
                          : block.type === "code"
                          ? "text-xs text-emerald-200 font-mono"
                          : block.type === "todo" && block.checked
                          ? "text-sm text-slate-400 line-through"
                          : "text-sm text-slate-100 placeholder:text-slate-500"
                      }`}
                    />
                  </div>
                )}

                {/* Slash Command Menu */}
                {slashIdx === idx && (
                  <div className="absolute left-0 top-full mt-1 z-30 w-64 glass-panel p-2 shadow-2xl space-y-0.5">
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase text-slate-400">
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
                          <Icon className="w-3.5 h-3.5 text-sky-300" />
                          <div>
                            <div className="font-medium">{cmd.label}</div>
                            <div className="text-[10px] text-slate-400">
                              {cmd.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* [[WikiLink]] Autocomplete Menu */}
                {wikiIdx === idx && wikiCandidates.length > 0 && (
                  <div className="absolute left-0 top-full mt-1 z-30 w-72 glass-panel p-2 shadow-2xl space-y-0.5">
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase text-slate-400 flex items-center gap-1">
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
                        <span className="truncate font-medium">
                          {cand.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add block helper */}
        <button
          onClick={() => addBlockAfter(blocks.length - 1, "paragraph")}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 pt-2 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add block
        </button>

        {/* Backlinks & AI Related Notes Footer */}
        <div className="mt-8 pt-5 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-slate-950/35 border border-white/10 p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-sky-300" />
              Backlinks &amp; Outgoing (
              {(page.backlinks?.length || 0) + (page.outgoing_links?.length || 0)}
              )
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(page.backlinks || []).map((b) => (
                <button
                  key={`in-${b.id}`}
                  onClick={() => onSelectPage(b.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-300/30 px-2.5 py-1 text-xs text-sky-100 hover:bg-sky-500/25 cursor-pointer"
                >
                  <span>{b.icon}</span>
                  <span>{b.title}</span>
                  <span className="text-[10px] opacity-70">← in</span>
                </button>
              ))}
              {(page.outgoing_links || []).map((o) => (
                <button
                  key={`out-${o.id}`}
                  onClick={() => onSelectPage(o.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-300/30 px-2.5 py-1 text-xs text-emerald-100 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <span>{o.icon}</span>
                  <span>{o.title}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-70" />
                </button>
              ))}
              {(page.backlinks?.length || 0) === 0 &&
                (page.outgoing_links?.length || 0) === 0 && (
                  <span className="text-xs text-slate-400">
                    No [[WikiLinks]] connected yet.
                  </span>
                )}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-950/35 border border-white/10 p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              AI Semantic Related Notes
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(page.related_pages || []).map((rp) => (
                <button
                  key={rp.id}
                  onClick={() => onSelectPage(rp.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-1 text-xs text-slate-100 hover:bg-white/20 cursor-pointer"
                >
                  <span>{rp.icon}</span>
                  <span>{rp.title}</span>
                  <span className="text-[10px] text-amber-300 font-mono">
                    {Math.round(rp.similarity * 100)}%
                  </span>
                </button>
              ))}
              {(page.related_pages?.length || 0) === 0 && (
                <span className="text-xs text-slate-400">
                  Add more content to discover semantic neighbors.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
