"use client";

import { useCallback, useEffect, useState } from "react";
import { AskCortexPanel } from "@/components/AskCortexPanel";
import { BlockEditor } from "@/components/BlockEditor";
import { KnowledgeGraphView } from "@/components/KnowledgeGraphView";
import {
  CommandPaletteModal,
  ImportModal,
  SettingsModal,
} from "@/components/Modals";
import { SidebarTree } from "@/components/SidebarTree";
import {
  createPage,
  deletePage,
  fetchPage,
  fetchPages,
  updatePage,
} from "@/lib/api";
import type { BlockItem, PageDetail } from "@/lib/types";

export default function CortexWorkspacePage() {
  const [pages, setPages] = useState<PageDetail[]>([]);
  const [activePage, setActivePage] = useState<PageDetail | null>(null);
  const [activeView, setActiveView] = useState<"editor" | "graph" | "rag">(
    "editor"
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async (selectId?: number) => {
    try {
      const list = await fetchPages();
      setPages(list);
      setBackendError(null);
      const targetId = selectId ?? list[0]?.id;
      if (targetId) {
        const detail = await fetchPage(targetId);
        setActivePage(detail);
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

  // Global Ctrl+K / Cmd+K Command Palette shortcut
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
    setActiveView("editor");
  }, []);

  const handleCreatePage = async (parentId: number | null = null) => {
    const created = await createPage({
      title: "Untitled Note",
      icon: "📝",
      parent_id: parentId,
      blocks: [
        {
          id: `blk_${Date.now()}`,
          type: "paragraph",
          content: "",
        },
      ],
    });
    await loadWorkspace(created.id);
    setActiveView("editor");
  };

  const handleSavePage = async (
    pageId: number,
    updates: Partial<{
      title: string;
      icon: string;
      blocks: BlockItem[];
      is_pinned: boolean;
    }>
  ) => {
    const updated = await updatePage(pageId, updates);
    setActivePage(updated);
    const refreshedList = await fetchPages();
    setPages(refreshedList);
  };

  const handleDeletePage = async (pageId: number) => {
    await deletePage(pageId);
    await loadWorkspace();
  };

  return (
    <div className="min-h-screen p-4 sm:p-5 max-w-[1480px] mx-auto flex flex-col lg:flex-row gap-4">
      <SidebarTree
        pages={pages}
        activePageId={activePage?.id ?? null}
        activeView={activeView}
        onSelectPage={handleSelectPage}
        onCreatePage={handleCreatePage}
        onSetView={setActiveView}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenImport={() => setImportOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 min-w-0 flex flex-col min-h-[calc(100vh-2.5rem)]">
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
        ) : activeView === "graph" ? (
          <KnowledgeGraphView onOpenPage={handleSelectPage} />
        ) : activeView === "rag" ? (
          <AskCortexPanel onOpenPage={handleSelectPage} />
        ) : activePage ? (
          <BlockEditor
            page={activePage}
            allPages={pages}
            onSave={handleSavePage}
            onDelete={handleDeletePage}
            onSelectPage={handleSelectPage}
          />
        ) : (
          <div className="glass-panel flex-1 flex items-center justify-center text-sm text-slate-300">
            Select or create a page to start writing.
          </div>
        )}
      </main>

      <CommandPaletteModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectPage={handleSelectPage}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(p) => loadWorkspace(p.id).then(() => setActiveView("editor"))}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
