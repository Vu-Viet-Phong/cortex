"use client";

import { useState } from "react";
import {
  Archive,
  Brain,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FolderArchive,
  KanbanSquare,
  Moon,
  Network,
  Pin,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { PageDetail } from "@/lib/types";

export type WorkspaceView =
  | "editor"
  | "graph"
  | "rag"
  | "flashcards"
  | "calendar"
  | "trash";

interface SidebarTreeProps {
  pages: PageDetail[];
  trashCount: number;
  activePageId: number | null;
  activeView: WorkspaceView;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSelectPage: (id: number) => void;
  onCreatePage: (
    parentId?: number | null,
    pageType?: "note" | "database"
  ) => void;
  onOpenDaily: () => void;
  onSetView: (view: WorkspaceView) => void;
  onOpenSearch: () => void;
  onOpenImport: () => void;
  onExportVault: () => void;
  onOpenSettings: () => void;
}

export function SidebarTree({
  pages,
  trashCount,
  activePageId,
  activeView,
  theme,
  onToggleTheme,
  onSelectPage,
  onCreatePage,
  onOpenDaily,
  onSetView,
  onOpenSearch,
  onOpenImport,
  onExportVault,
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
                ? "bg-white/92 text-slate-900 font-semibold shadow-sm"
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
              {page.page_type === "database" && (
                <span
                  className={`rounded px-1 text-[9px] font-semibold ${
                    isActive
                      ? "bg-slate-900/15 text-slate-800"
                      : "bg-emerald-400/20 text-emerald-200"
                  }`}
                >
                  DB
                </span>
              )}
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
                onCreatePage(page.id, "note");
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
      <div className="glass-panel p-4 flex flex-col gap-3 h-full max-h-[calc(100vh-2.5rem)]">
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
                AI Second Brain v2.1
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onToggleTheme}
              title={theme === "dark" ? "Switch to Light Glass" : "Switch to Dark Glass"}
              className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-500" />
              )}
            </button>
            <button
              onClick={onOpenSettings}
              title="AI & Security Settings"
              className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Search */}
        <button
          onClick={onOpenSearch}
          className="flex items-center justify-between rounded-full bg-slate-950/45 border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:border-white/35 hover:text-white transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5" /> Quick Search
          </span>
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px]">
            Ctrl K
          </kbd>
        </button>

        {/* Primary App Modes */}
        <div className="space-y-1">
          <button
            onClick={onOpenDaily}
            className="w-full flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 transition cursor-pointer"
          >
            <CalendarDays className="w-3.5 h-3.5 text-amber-300" />
            Today&apos;s Daily Note
          </button>
          <button
            onClick={() => onSetView("calendar")}
            className={`w-full flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              activeView === "calendar"
                ? "bg-white/95 text-slate-900 font-semibold"
                : "text-slate-100 hover:bg-white/10"
            }`}
          >
            <Archive className="w-3.5 h-3.5 text-sky-300" />
            Calendar &amp; Deadlines
          </button>
          <button
            onClick={() => onSetView("rag")}
            className={`w-full flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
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
            className={`w-full flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              activeView === "graph"
                ? "bg-white/95 text-slate-900 font-semibold"
                : "text-slate-100 hover:bg-white/10"
            }`}
          >
            <Network className="w-3.5 h-3.5 text-emerald-400" />
            Knowledge Graph
          </button>
          <button
            onClick={() => onSetView("flashcards")}
            className={`w-full flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              activeView === "flashcards"
                ? "bg-white/95 text-slate-900 font-semibold"
                : "text-slate-100 hover:bg-white/10"
            }`}
          >
            <Brain className="w-3.5 h-3.5 text-rose-400" />
            Flashcard Study Mode
          </button>
        </div>

        {/* Workspace Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Workspace ({pages.length})
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onCreatePage(null, "note")}
              title="New Note Page"
              className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2 py-0.5 text-[11px] text-white cursor-pointer"
            >
              <FilePlus2 className="w-3 h-3" /> Note
            </button>
            <button
              onClick={() => onCreatePage(null, "database")}
              title="New Kanban / Table Database"
              className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/30 px-2 py-0.5 text-[11px] text-emerald-100 cursor-pointer"
            >
              <KanbanSquare className="w-3 h-3" /> Board
            </button>
          </div>
        </div>

        {/* Recursive Page Tree */}
        <div className="flex-1 overflow-y-auto space-y-0.5 pr-1">
          {renderBranch(null)}
        </div>

        {/* Footer Actions: Trash + Import + Vault Backup */}
        <div className="space-y-1.5 pt-2 border-t border-white/10">
          <button
            onClick={() => onSetView("trash")}
            className={`w-full flex items-center justify-between rounded-xl px-3 py-1.5 text-xs transition cursor-pointer ${
              activeView === "trash"
                ? "bg-white/95 text-slate-900 font-semibold"
                : "text-slate-300 hover:bg-white/10"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5 text-rose-300" /> Trash
            </span>
            {trashCount > 0 && (
              <span className="rounded-full bg-rose-500/25 px-1.5 py-0.5 text-[10px] text-rose-200">
                {trashCount}
              </span>
            )}
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onOpenImport}
              className="btn-pill-secondary inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5 text-sky-300" />
              Import
            </button>
            <button
              onClick={onExportVault}
              title="Export Full Vault (.zip)"
              className="btn-pill-secondary inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium cursor-pointer"
            >
              <FolderArchive className="w-3.5 h-3.5 text-emerald-300" />
              Backup .zip
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
