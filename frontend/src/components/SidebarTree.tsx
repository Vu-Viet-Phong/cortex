"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  Network,
  Pin,
  Plus,
  Search,
  Settings,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import type { PageDetail } from "@/lib/types";

interface SidebarTreeProps {
  pages: PageDetail[];
  activePageId: number | null;
  activeView: "editor" | "graph" | "rag";
  onSelectPage: (id: number) => void;
  onCreatePage: (parentId?: number | null) => void;
  onSetView: (view: "editor" | "graph" | "rag") => void;
  onOpenSearch: () => void;
  onOpenImport: () => void;
  onOpenSettings: () => void;
}

export function SidebarTree({
  pages,
  activePageId,
  activeView,
  onSelectPage,
  onCreatePage,
  onSetView,
  onOpenSearch,
  onOpenImport,
  onOpenSettings,
}: SidebarTreeProps) {
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});

  const byParent = new Map<number | null, PageDetail[]>();
  for (const p of pages) {
    const key = p.parent_id ?? null;
    const arr = byParent.get(key) || [];
    arr.push(p);
    byParent.set(key, arr);
  }

  const toggle = (id: number) =>
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  const renderBranch = (parentId: number | null, depth = 0) => {
    const children = byParent.get(parentId) || [];
    return children.map((page) => {
      const subPages = byParent.get(page.id) || [];
      const hasChildren = subPages.length > 0;
      const isCollapsed = Boolean(collapsed[page.id]);
      const isActive = activeView === "editor" && activePageId === page.id;

      return (
        <div key={page.id}>
          <div
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={`group flex items-center justify-between gap-1 rounded-xl pr-2 py-1.5 text-xs cursor-pointer transition ${
              isActive
                ? "bg-white/90 text-slate-900 font-semibold shadow-sm"
                : "text-slate-200 hover:bg-white/10"
            }`}
            onClick={() => {
              onSelectPage(page.id);
              onSetView("editor");
            }}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (hasChildren) toggle(page.id);
                }}
                className={`p-0.5 rounded hover:bg-black/10 ${
                  hasChildren ? "opacity-80" : "opacity-0 pointer-events-none"
                }`}
              >
                {isCollapsed ? (
                  <ChevronRight className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
              <span className="text-sm leading-none">{page.icon}</span>
              <span className="truncate">{page.title}</span>
              {page.is_pinned && (
                <Pin
                  className={`w-2.5 h-2.5 shrink-0 ${
                    isActive ? "text-slate-700" : "text-amber-300"
                  }`}
                />
              )}
            </div>

            <button
              type="button"
              title="Add sub-page"
              onClick={(e) => {
                e.stopPropagation();
                onCreatePage(page.id);
              }}
              className={`opacity-0 group-hover:opacity-100 p-0.5 rounded transition ${
                isActive ? "hover:bg-slate-900/15" : "hover:bg-white/15"
              }`}
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          {hasChildren && !isCollapsed && (
            <div className="mt-0.5">{renderBranch(page.id, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <aside className="w-72 shrink-0 flex flex-col gap-3">
      <div className="glass-panel p-4 flex flex-col gap-3 h-full">
        {/* Brand */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-full bg-white/95 text-slate-900 flex items-center justify-center font-bold text-sm shadow">
              C
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">
                Cortex
              </div>
              <div className="text-[10px] text-slate-300">
                AI Second Brain
              </div>
            </div>
          </div>

          <button
            onClick={onOpenSettings}
            title="AI Provider Settings"
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Search */}
        <button
          onClick={onOpenSearch}
          className="flex items-center justify-between rounded-full bg-slate-950/40 border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:border-white/35 hover:text-white transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5" /> Quick Search
          </span>
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px]">
            Ctrl K
          </kbd>
        </button>

        {/* Primary Modes */}
        <div className="space-y-1">
          <button
            onClick={() => onSetView("rag")}
            className={`w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition cursor-pointer ${
              activeView === "rag"
                ? "bg-white/95 text-slate-900 font-semibold"
                : "text-slate-100 hover:bg-white/10"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            Ask Cortex AI (RAG)
          </button>
          <button
            onClick={() => onSetView("graph")}
            className={`w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition cursor-pointer ${
              activeView === "graph"
                ? "bg-white/95 text-slate-900 font-semibold"
                : "text-slate-100 hover:bg-white/10"
            }`}
          >
            <Network className="w-3.5 h-3.5 text-emerald-400" />
            Knowledge Graph
          </button>
        </div>

        {/* Pages Header */}
        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Workspace ({pages.length})
          </span>
          <button
            onClick={() => onCreatePage(null)}
            title="New Root Page"
            className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2 py-0.5 text-[11px] text-white cursor-pointer"
          >
            <FilePlus2 className="w-3 h-3" /> New
          </button>
        </div>

        {/* Recursive Tree */}
        <div className="flex-1 overflow-y-auto space-y-0.5 pr-1 max-h-[430px]">
          {renderBranch(null)}
        </div>

        {/* Bottom Import Button */}
        <button
          onClick={onOpenImport}
          className="btn-pill-secondary w-full inline-flex items-center justify-center gap-2 py-2 text-xs font-medium cursor-pointer"
        >
          <UploadCloud className="w-3.5 h-3.5 text-sky-300" />
          Import PDF / Markdown
        </button>
      </div>
    </aside>
  );
}
