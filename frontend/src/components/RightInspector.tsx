"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Bot,
  FileText,
  Link2,
  ListTree,
  PlusCircle,
  Send,
  Sparkles,
} from "lucide-react";
import { askCortexRag } from "@/lib/api";
import type { PageDetail } from "@/lib/types";

interface RightInspectorProps {
  page: PageDetail;
  onSelectPage: (pageId: number) => void;
  onInsertBlock: (content: string) => void;
}

export function RightInspector({
  page,
  onSelectPage,
  onInsertBlock,
}: RightInspectorProps) {
  const [tab, setTab] = useState<"links" | "copilot" | "stats">("links");
  const [question, setQuestion] = useState("");
  const [copilotAns, setCopilotAns] = useState<string | null>(null);
  const [copilotMode, setCopilotMode] = useState<string>("local");
  const [loading, setLoading] = useState(false);

  const headings = (page.blocks || []).filter((b) =>
    ["h1", "h2", "h3"].includes(b.type)
  );

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || loading) return;
    setLoading(true);
    try {
      const res = await askCortexRag(question, 3);
      setCopilotAns(res.answer);
      setCopilotMode(res.mode);
    } finally {
      setLoading(false);
    }
  };

  const readingMinutes = Math.max(1, Math.ceil((page.word_count || 0) / 180));

  return (
    <aside className="w-80 shrink-0 hidden xl:flex flex-col">
      <div className="glass-panel p-4 flex flex-col gap-3 h-full max-h-[calc(100vh-2.5rem)] overflow-y-auto">
        {/* Inspector Tab Switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-full bg-slate-950/45 p-1 border border-white/15">
          {[
            { id: "links", label: "Links", icon: Link2 },
            { id: "copilot", label: "Copilot", icon: Bot },
            { id: "stats", label: "Outline", icon: ListTree },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as "links" | "copilot" | "stats")}
                className={`inline-flex items-center justify-center gap-1 rounded-full py-1.5 text-[11px] font-medium cursor-pointer transition ${
                  active
                    ? "bg-white/95 text-slate-900 font-semibold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Icon className="w-3 h-3" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === "links" && (
          <div className="space-y-4">
            {/* Incoming Backlinks */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                <span>Incoming Backlinks</span>
                <span className="text-sky-300">{page.backlinks?.length || 0}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Other notes that link to <strong>{page.title}</strong> via{" "}
                <code>[[WikiLink]]</code>:
              </p>
              <div className="space-y-1.5">
                {(page.backlinks || []).map((b) => (
                  <button
                    key={b.id}
                    onClick={() => onSelectPage(b.id)}
                    className="w-full flex items-center justify-between rounded-xl bg-sky-500/15 border border-sky-300/25 px-3 py-2 text-xs text-sky-100 hover:bg-sky-500/25 cursor-pointer transition"
                  >
                    <span className="truncate">
                      {b.icon} {b.title}
                    </span>
                    <span className="text-[10px] opacity-75">← in</span>
                  </button>
                ))}
                {(page.backlinks?.length || 0) === 0 && (
                  <div className="text-xs text-slate-500 italic">
                    No incoming backlinks yet.
                  </div>
                )}
              </div>
            </div>

            {/* Outgoing Links */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                <span>Outgoing Links</span>
                <span className="text-emerald-300">
                  {page.outgoing_links?.length || 0}
                </span>
              </div>
              <div className="space-y-1.5">
                {(page.outgoing_links || []).map((o) => (
                  <button
                    key={o.id}
                    onClick={() => onSelectPage(o.id)}
                    className="w-full flex items-center justify-between rounded-xl bg-emerald-500/15 border border-emerald-300/25 px-3 py-2 text-xs text-emerald-100 hover:bg-emerald-500/25 cursor-pointer transition"
                  >
                    <span className="truncate">
                      {o.icon} {o.title}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-75" />
                  </button>
                ))}
              </div>
            </div>

            {/* AI Semantic Related Notes */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                AI Semantic Related
              </div>
              <div className="space-y-1.5">
                {(page.related_pages || []).map((rp) => (
                  <button
                    key={rp.id}
                    onClick={() => onSelectPage(rp.id)}
                    className="w-full flex items-center justify-between rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-xs text-slate-100 hover:bg-white/15 cursor-pointer transition"
                  >
                    <span className="truncate">
                      {rp.icon} {rp.title}
                    </span>
                    <span className="text-[10px] font-mono text-amber-300">
                      {Math.round(rp.similarity * 100)}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "copilot" && (
          <div className="flex-1 flex flex-col gap-3">
            <div className="text-xs text-slate-300">
              Ask AI without leaving your current note. Insert insights directly
              as a callout block.
            </div>
            <form onSubmit={handleAsk} className="flex gap-1.5">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about this note or workspace..."
                className="flex-1 min-w-0 rounded-full bg-slate-950/55 border border-white/20 px-3 py-1.5 text-xs text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="btn-pill-primary p-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            {copilotAns && (
              <div className="rounded-2xl bg-slate-950/50 border border-white/15 p-3 space-y-2.5 text-xs text-slate-100 flex-1 overflow-y-auto">
                <div className="text-[10px] uppercase text-sky-300 font-semibold">
                  {copilotMode}
                </div>
                <div className="whitespace-pre-wrap leading-relaxed">
                  {copilotAns.replace(/\*\*/g, "")}
                </div>
                {page.page_type !== "database" && (
                  <button
                    onClick={() => onInsertBlock(copilotAns)}
                    className="btn-pill-secondary w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5 text-emerald-300" />
                    Insert into Current Note
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "stats" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <ListTree className="w-3.5 h-3.5 text-sky-300" />
                Table of Contents
              </div>
              {headings.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Add H1/H2/H3 blocks to build an outline.
                </p>
              ) : (
                <div className="space-y-1">
                  {headings.map((h) => (
                    <div
                      key={h.id}
                      className={`text-xs text-slate-200 truncate ${
                        h.type === "h1"
                          ? "font-semibold text-white"
                          : h.type === "h2"
                          ? "pl-3 text-slate-200"
                          : "pl-6 text-slate-400"
                      }`}
                    >
                      {h.content}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-emerald-300" />
                Document Metrics
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-950/40 border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Words</div>
                  <div className="text-base font-bold text-white">
                    {page.word_count}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/40 border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Read Time</div>
                  <div className="text-base font-bold text-sky-300">
                    {readingMinutes} min
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/40 border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Blocks</div>
                  <div className="text-base font-bold text-white">
                    {page.blocks?.length || 0}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/40 border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Type</div>
                  <div className="text-sm font-bold text-emerald-300 uppercase">
                    {page.page_type || "note"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
