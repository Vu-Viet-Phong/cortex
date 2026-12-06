"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import type { PageSummary } from "@/lib/types";

interface TrashViewProps {
  items: PageSummary[];
  onRestore: (pageId: number) => void;
  onPermanentDelete: (pageId: number) => void;
}

export function TrashView({
  items,
  onRestore,
  onPermanentDelete,
}: TrashViewProps) {
  return (
    <div className="glass-panel flex-1 p-6 space-y-4 overflow-y-auto">
      <div className="border-b border-white/10 pb-3">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Trash2 className="w-4 h-4 text-rose-300" />
          Recently Deleted (Trash)
        </h2>
        <p className="text-xs text-slate-300">
          Restore accidentally deleted notes or purge them permanently from SQLite.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="py-16 text-center text-sm text-slate-400">
          Trash is empty. Deleted pages will appear here safely.
        </div>
      ) : (
        <div className="space-y-2.5 max-w-3xl">
          {items.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-slate-950/40 border border-white/15 px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {p.icon} {p.title}
                </div>
                <div className="text-[11px] text-slate-400">
                  {p.page_type.toUpperCase()} • Deleted{" "}
                  {p.deleted_at ? p.deleted_at.slice(0, 16).replace("T", " ") : ""}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-xs">
                <button
                  onClick={() => onRestore(p.id)}
                  className="btn-pill-secondary inline-flex items-center gap-1.5 px-3 py-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-300" />
                  Restore
                </button>
                <button
                  onClick={() => onPermanentDelete(p.id)}
                  className="rounded-full border border-rose-400/40 bg-rose-500/20 text-rose-100 hover:bg-rose-500/35 px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Forever
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
