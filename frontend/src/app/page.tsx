"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { AskCortexPanel } from "@/components/AskCortexPanel";
import { BlockEditor } from "@/components/BlockEditor";
import { CalendarView } from "@/components/CalendarView";
import { DatabaseView } from "@/components/DatabaseView";
import { FlashcardStudyView } from "@/components/FlashcardStudyView";
import { KnowledgeGraphView } from "@/components/KnowledgeGraphView";
import {
  CommandPaletteModal,
  ConfirmDeleteModal,
  ImportModal,
  SettingsModal,
} from "@/components/Modals";
import { RightInspector } from "@/components/RightInspector";
import { SidebarTree, type WorkspaceView } from "@/components/SidebarTree";
import { TrashView } from "@/components/TrashView";
import {
  createPage,
  deletePage,
  downloadVaultBackup,
  duplicatePage,
  fetchPage,
  fetchPages,
  fetchTrash,
  openDailyNote,
  restorePage,
  updatePage,
} from "@/lib/api";
import type {
  BlockItem,
  DatabaseTaskItem,
  PageDetail,
  PageSummary,
} from "@/lib/types";

export default function CortexWorkspacePage() {
  const [pages, setPages] = useState<PageDetail[]>([]);
  const [trash, setTrash] = useState<PageSummary[]>([]);
  const [openTabs, setOpenTabs] = useState<PageDetail[]>([]);
  const [activePage, setActivePage] = useState<PageDetail | null>(null);
  const [activeView, setActiveView] = useState<WorkspaceView>("editor");
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PageDetail | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [backendError, setBackendError] = useState<string | null>(null);

  useEffect(() => {
    const savedTheme =
      typeof window !== "undefined"
        ? (window.localStorage.getItem("cortex_theme") as "dark" | "light" | null)
        : null;
    const initial = savedTheme === "light" ? "light" : "dark";
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("cortex_theme", next);
    }
  };

  const pushTab = (page: PageDetail) => {
    setOpenTabs((prev) => {
      const exists = prev.some((t) => t.id === page.id);
      if (exists) return prev.map((t) => (t.id === page.id ? page : t));
      return [...prev.slice(-5), page];
    });
  };

  const loadWorkspace = useCallback(async (selectId?: number) => {
    try {
      const [list, trashList] = await Promise.all([fetchPages(), fetchTrash()]);
      setPages(list);
      setTrash(trashList);
      setBackendError(null);
      const targetId = selectId ?? list[0]?.id;
      if (targetId) {
        const detail = await fetchPage(targetId);
        setActivePage(detail);
        pushTab(detail);
      } else {
        setActivePage(null);
      }
    } catch (e) {
      setBackendError(
        e instanceof Error
          ? e.message
          : "Cannot reach Cortex FastAPI backend at http://127.0.0.1:8000"
      );
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSelectPage = useCallback(async (pageId: number) => {
    const detail = await fetchPage(pageId);
    setActivePage(detail);
    pushTab(detail);
    setActiveView("editor");
  }, []);

  const handleCreatePage = async (
    parentId: number | null = null,
    pageType: "note" | "database" = "note"
  ) => {
    const created = await createPage({
      title: pageType === "database" ? "New Kanban Board" : "Untitled Note",
      icon: pageType === "database" ? "📋" : "📝",
      page_type: pageType,
      parent_id: parentId,
      blocks:
        pageType === "note"
          ? [{ id: `blk_${Date.now()}`, type: "paragraph", content: "" }]
          : [],
      database_items:
        pageType === "database"
          ? [
              {
                id: `t_${Date.now()}`,
                title: "First Task",
                status: "To Do",
                priority: "Medium",
                due_date: new Date().toISOString().slice(0, 10),
                tag: "general",
                notes: "",
              },
            ]
          : [],
    });
    await loadWorkspace(created.id);
    setActiveView("editor");
  };

  const handleOpenDaily = async (dateStr?: string) => {
    const daily = await openDailyNote(dateStr);
    await loadWorkspace(daily.id);
    setActiveView("editor");
  };

  const handleSavePage = async (
    pageId: number,
    updates: Partial<{
      title: string;
      icon: string;
      cover_gradient: string;
      parent_id: number | null;
      blocks: BlockItem[];
      database_items: DatabaseTaskItem[];
      is_pinned: boolean;
    }>
  ) => {
    const updated = await updatePage(pageId, updates);
    setActivePage(updated);
    pushTab(updated);
    const refreshedList = await fetchPages();
    setPages(refreshedList);
  };

  const handleDuplicatePage = async (pageId: number) => {
    const dup = await duplicatePage(pageId);
    await loadWorkspace(dup.id);
    setActiveView("editor");
  };

  const requestDeletePage = (pageId: number) => {
    const target = pages.find((p) => p.id === pageId) || activePage;
    if (target) setDeleteTarget(target);
  };

  const confirmSoftDelete = async (pageId: number) => {
    setDeleteTarget(null);
    await deletePage(pageId, false);
    setOpenTabs((prev) => prev.filter((t) => t.id !== pageId));
    await loadWorkspace();
  };

  const handleRestore = async (pageId: number) => {
    const restored = await restorePage(pageId);
    await loadWorkspace(restored.id);
    setActiveView("editor");
  };

  const handlePermanentDelete = async (pageId: number) => {
    await deletePage(pageId, true);
    const trashList = await fetchTrash();
    setTrash(trashList);
  };

  const handleInsertFromCopilot = async (text: string) => {
    if (!activePage || activePage.page_type === "database") return;
    const newBlock: BlockItem = {
      id: `ai_${Date.now()}`,
      type: "callout",
      content: text.replace(/\*\*/g, ""),
    };
    await handleSavePage(activePage.id, {
      blocks: [...activePage.blocks, newBlock],
    });
  };

  const closeTab = (id: number) => {
    setOpenTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activePage?.id === id && next.length > 0) {
        handleSelectPage(next[next.length - 1].id);
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen p-3 sm:p-4 max-w-[1680px] mx-auto flex flex-col lg:flex-row gap-3.5">
      <SidebarTree
        pages={pages}
        trashCount={trash.length}
        activePageId={activePage?.id ?? null}
        activeView={activeView}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSelectPage={handleSelectPage}
        onCreatePage={handleCreatePage}
        onOpenDaily={() => handleOpenDaily()}
        onSetView={setActiveView}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenImport={() => setImportOpen(true)}
        onExportVault={downloadVaultBackup}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 min-w-0 flex flex-col gap-2.5 max-h-[calc(100vh-2rem)]">
        {/* Multi-Tab App Bar */}
        {openTabs.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
            {openTabs.map((t) => {
              const isCur = activeView === "editor" && activePage?.id === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => handleSelectPage(t.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs cursor-pointer transition shrink-0 ${
                    isCur
                      ? "bg-white/92 text-slate-900 font-semibold shadow"
                      : "bg-slate-950/45 text-slate-200 border border-white/15 hover:bg-slate-950/65"
                  }`}
                >
                  <span>{t.icon}</span>
                  <span className="max-w-[140px] truncate">{t.title}</span>
                  {openTabs.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(t.id);
                      }}
                      className="opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {backendError ? (
          <div className="glass-panel p-6 text-sm text-rose-200 space-y-2">
            <div className="font-semibold text-white">
              Cortex Backend Not Running
            </div>
            <p className="text-xs">{backendError}</p>
            <code className="block bg-slate-950/50 p-2 rounded-lg text-xs">
              uvicorn backend.app.main:app --reload --port 8000
            </code>
          </div>
        ) : activeView === "calendar" ? (
          <CalendarView
            pages={pages}
            onOpenPage={handleSelectPage}
            onOpenDailyDate={(dateStr) => handleOpenDaily(dateStr)}
          />
        ) : activeView === "trash" ? (
          <TrashView
            items={trash}
            onRestore={handleRestore}
            onPermanentDelete={handlePermanentDelete}
          />
        ) : activeView === "graph" ? (
          <KnowledgeGraphView onOpenPage={handleSelectPage} />
        ) : activeView === "rag" ? (
          <AskCortexPanel onOpenPage={handleSelectPage} />
        ) : activeView === "flashcards" ? (
          <FlashcardStudyView pages={pages} />
        ) : activePage ? (
          activePage.page_type === "database" ? (
            <DatabaseView
              page={activePage}
              allPages={pages}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((v) => !v)}
              onSave={handleSavePage}
              onDuplicate={handleDuplicatePage}
              onDelete={requestDeletePage}
            />
          ) : (
            <BlockEditor
              page={activePage}
              allPages={pages}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((v) => !v)}
              onSave={handleSavePage}
              onDuplicate={handleDuplicatePage}
              onDelete={requestDeletePage}
              onOpenFlashcards={() => setActiveView("flashcards")}
            />
          )
        ) : (
          <div className="glass-panel flex-1 flex items-center justify-center text-sm text-slate-300">
            Select or create a page to start writing.
          </div>
        )}
      </main>

      {/* Right Inspector Column */}
      {activeView === "editor" && activePage && inspectorOpen && (
        <RightInspector
          page={activePage}
          onSelectPage={handleSelectPage}
          onInsertBlock={handleInsertFromCopilot}
        />
      )}

      <CommandPaletteModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectPage={handleSelectPage}
      />

      <ConfirmDeleteModal
        page={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmSoftDelete}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(p) =>
          loadWorkspace(p.id).then(() => setActiveView("editor"))
        }
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
