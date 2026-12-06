"use client";

import { useEffect, useState } from "react";
import {
  Copy,
  KanbanSquare,
  PanelRight,
  Pencil,
  Pin,
  Plus,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import type { DatabaseTaskItem, PageDetail } from "@/lib/types";

interface DatabaseViewProps {
  page: PageDetail;
  allPages: PageDetail[];
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onSave: (
    pageId: number,
    updates: Partial<{
      title: string;
      parent_id: number | null;
      database_items: DatabaseTaskItem[];
      is_pinned: boolean;
    }>
  ) => Promise<void>;
  onDuplicate: (pageId: number) => void;
  onDelete: (pageId: number) => void;
}

const COLUMNS: Array<DatabaseTaskItem["status"]> = [
  "To Do",
  "In Progress",
  "Done",
];

const PRIORITY_STYLE: Record<DatabaseTaskItem["priority"], string> = {
  High: "bg-rose-400/20 border-rose-300/40 text-rose-200",
  Medium: "bg-amber-400/20 border-amber-300/40 text-amber-200",
  Low: "bg-emerald-400/20 border-emerald-300/40 text-emerald-200",
};

export function DatabaseView({
  page,
  allPages,
  inspectorOpen,
  onToggleInspector,
  onSave,
  onDuplicate,
  onDelete,
}: DatabaseViewProps) {
  const [title, setTitle] = useState(page.title);
  const [items, setItems] = useState<DatabaseTaskItem[]>(
    page.database_items || []
  );
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] =
    useState<DatabaseTaskItem["priority"]>("Medium");
  const [newDue, setNewDue] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [dragId, setDragId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<DatabaseTaskItem | null>(null);

  useEffect(() => {
    setTitle(page.title);
    setItems(page.database_items || []);
    setEditingTask(null);
  }, [page.id, page.database_items]);

  const commitItems = async (next: DatabaseTaskItem[], nextTitle = title) => {
    setItems(next);
    await onSave(page.id, { title: nextTitle, database_items: next });
  };

  const addTask = async (status: DatabaseTaskItem["status"] = "To Do") => {
    if (!newTitle.trim()) return;
    const item: DatabaseTaskItem = {
      id: `task_${Date.now()}`,
      title: newTitle.trim(),
      status,
      priority: newPriority,
      due_date: newDue,
      tag: "task",
      notes: "",
    };
    setNewTitle("");
    await commitItems([item, ...items]);
  };

  const moveStatus = async (
    taskId: string,
    status: DatabaseTaskItem["status"]
  ) => {
    const next = items.map((it) => (it.id === taskId ? { ...it, status } : it));
    setDragId(null);
    await commitItems(next);
  };

  const saveTaskEdit = async () => {
    if (!editingTask) return;
    const next = items.map((it) =>
      it.id === editingTask.id ? editingTask : it
    );
    setEditingTask(null);
    await commitItems(next);
  };

  const removeTask = async (taskId: string) => {
    await commitItems(items.filter((it) => it.id !== taskId));
  };

  const parentCandidates = allPages.filter((p) => p.id !== page.id);

  return (
    <div className="glass-panel flex-1 overflow-y-auto flex flex-col">
      {/* Cover Header */}
      <div
        className={`h-20 w-full rounded-t-[20px] bg-gradient-to-r ${page.cover_gradient} border-b border-white/10 px-6 flex items-center justify-end gap-2 shrink-0`}
      >
        <select
          value={page.parent_id ?? ""}
          onChange={(e) =>
            onSave(page.id, {
              parent_id: e.target.value ? Number(e.target.value) : null,
            })
          }
          title="Move under parent page"
          className="rounded-full bg-slate-950/55 border border-white/15 px-2.5 py-1 text-[11px] text-slate-200 max-w-[140px]"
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

        <button
          onClick={() => onSave(page.id, { is_pinned: !page.is_pinned })}
          title={page.is_pinned ? "Unpin" : "Pin"}
          className={`p-2 rounded-full border transition cursor-pointer ${
            page.is_pinned
              ? "bg-amber-400/25 border-amber-300/45 text-amber-200"
              : "bg-slate-950/55 border-white/15 text-slate-200"
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDuplicate(page.id)}
          title="Duplicate Board"
          className="p-2 rounded-full bg-slate-950/55 border border-white/15 text-slate-200 hover:bg-slate-950/75 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onToggleInspector}
          title="Toggle Right Inspector"
          className={`p-2 rounded-full border transition cursor-pointer ${
            inspectorOpen
              ? "bg-white/90 text-slate-900 border-white"
              : "bg-slate-950/55 border-white/15 text-slate-200"
          }`}
        >
          <PanelRight className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDelete(page.id)}
          title="Move Board to Trash"
          className="p-2 rounded-full bg-slate-950/55 border border-white/15 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-6 space-y-5 flex-1">
        {/* Title + View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-[220px]">
            <span className="text-3xl">{page.icon}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => commitItems(items, title)}
              className="bg-transparent text-2xl font-bold text-white focus:outline-none w-full"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs cursor-pointer transition ${
                viewMode === "kanban"
                  ? "bg-white/95 text-slate-900 font-semibold"
                  : "bg-slate-950/45 text-slate-200 border border-white/15"
              }`}
            >
              <KanbanSquare className="w-3.5 h-3.5" /> Kanban Board
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs cursor-pointer transition ${
                viewMode === "table"
                  ? "bg-white/95 text-slate-900 font-semibold"
                  : "bg-slate-950/45 text-slate-200 border border-white/15"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> Table View
            </button>
          </div>
        </div>

        {/* Quick Add Task Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTask("To Do");
          }}
          className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-950/35 border border-white/15 p-3 text-xs"
        >
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a new task or research item..."
            className="flex-1 min-w-[180px] bg-transparent px-2 text-white focus:outline-none"
          />
          <input
            type="date"
            value={newDue}
            onChange={(e) => setNewDue(e.target.value)}
            className="rounded-full bg-slate-950/60 border border-white/20 px-3 py-1 text-slate-100"
          />
          <select
            value={newPriority}
            onChange={(e) =>
              setNewPriority(e.target.value as DatabaseTaskItem["priority"])
            }
            className="rounded-full bg-slate-950/60 border border-white/20 px-3 py-1 text-slate-100"
          >
            <option value="High" className="bg-slate-900">High Priority</option>
            <option value="Medium" className="bg-slate-900">Medium Priority</option>
            <option value="Low" className="bg-slate-900">Low Priority</option>
          </select>
          <button
            type="submit"
            className="btn-pill-primary inline-flex items-center gap-1 px-4 py-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Task
          </button>
        </form>

        {viewMode === "kanban" ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {COLUMNS.map((col) => {
              const colItems = items.filter((it) => it.status === col);
              return (
                <div
                  key={col}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => dragId && moveStatus(dragId, col)}
                  className="rounded-2xl bg-slate-950/35 border border-white/15 p-3.5 space-y-3 min-h-[320px]"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-white">
                    <span>{col}</span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-200">
                      {colItems.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {colItems.map((card) => (
                      <div
                        key={card.id}
                        draggable
                        onDragStart={() => setDragId(card.id)}
                        className="rounded-2xl bg-white/8 hover:bg-white/12 border border-white/15 p-3 space-y-2 cursor-grab active:cursor-grabbing transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTask(card)}
                            className="text-left text-xs font-semibold text-white leading-snug hover:text-sky-300 cursor-pointer"
                          >
                            {card.title}
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingTask(card)}
                              className="text-slate-400 hover:text-sky-300 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeTask(card.id)}
                              className="text-slate-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {card.notes && (
                          <p className="text-[11px] text-slate-300 line-clamp-2">
                            {card.notes}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_STYLE[card.priority]}`}
                            >
                              {card.priority}
                            </span>
                            {card.due_date && (
                              <span className="text-[10px] font-mono text-slate-400">
                                {card.due_date}
                              </span>
                            )}
                          </div>
                          <select
                            value={card.status}
                            onChange={(e) =>
                              moveStatus(
                                card.id,
                                e.target.value as DatabaseTaskItem["status"]
                              )
                            }
                            className="rounded-full bg-slate-950/55 border border-white/15 px-2 py-0.5 text-[10px] text-slate-200 cursor-pointer"
                          >
                            {COLUMNS.map((s) => (
                              <option key={s} value={s} className="bg-slate-900">
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-slate-950/35 border border-white/15 p-3">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/20 text-slate-300 uppercase">
                  <th className="py-2 px-3">Task</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Priority</th>
                  <th className="py-2 px-3">Due</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {items.map((row) => (
                  <tr key={row.id} className="hover:bg-white/5">
                    <td
                      onClick={() => setEditingTask(row)}
                      className="py-2.5 px-3 font-medium text-white cursor-pointer hover:text-sky-300"
                    >
                      {row.title}
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={row.status}
                        onChange={(e) =>
                          moveStatus(
                            row.id,
                            e.target.value as DatabaseTaskItem["status"]
                          )
                        }
                        className="rounded-full bg-slate-950/55 border border-white/20 px-2.5 py-1 text-xs text-slate-100"
                      >
                        {COLUMNS.map((s) => (
                          <option key={s} value={s} className="bg-slate-900">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_STYLE[row.priority]}`}
                      >
                        {row.priority}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-300">
                      {row.due_date || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      <button
                        onClick={() => setEditingTask(row)}
                        className="text-slate-400 hover:text-sky-300 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5 inline" />
                      </button>
                      <button
                        onClick={() => removeTask(row.id)}
                        className="text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Kanban Card Detail Edit Modal */}
      {editingTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          onClick={() => setEditingTask(null)}
        >
          <div
            className="popover-solid w-full max-w-md p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-white">
                Edit Database Item
              </div>
              <button
                onClick={() => setEditingTask(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-slate-300">Title</span>
              <input
                value={editingTask.title}
                onChange={(e) =>
                  setEditingTask({ ...editingTask, title: e.target.value })
                }
                className="w-full rounded-xl bg-slate-950/60 border border-white/20 px-3 py-2 text-white"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="text-slate-300">Status</span>
                <select
                  value={editingTask.status}
                  onChange={(e) =>
                    setEditingTask({
                      ...editingTask,
                      status: e.target.value as DatabaseTaskItem["status"],
                    })
                  }
                  className="w-full rounded-xl bg-slate-950/60 border border-white/20 px-2 py-2 text-white"
                >
                  {COLUMNS.map((s) => (
                    <option key={s} value={s} className="bg-slate-900">
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Priority</span>
                <select
                  value={editingTask.priority}
                  onChange={(e) =>
                    setEditingTask({
                      ...editingTask,
                      priority: e.target.value as DatabaseTaskItem["priority"],
                    })
                  }
                  className="w-full rounded-xl bg-slate-950/60 border border-white/20 px-2 py-2 text-white"
                >
                  <option value="High" className="bg-slate-900">High</option>
                  <option value="Medium" className="bg-slate-900">Medium</option>
                  <option value="Low" className="bg-slate-900">Low</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Due Date</span>
                <input
                  type="date"
                  value={editingTask.due_date}
                  onChange={(e) =>
                    setEditingTask({ ...editingTask, due_date: e.target.value })
                  }
                  className="w-full rounded-xl bg-slate-950/60 border border-white/20 px-2 py-2 text-white"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-slate-300">Notes</span>
              <textarea
                rows={3}
                value={editingTask.notes}
                onChange={(e) =>
                  setEditingTask({ ...editingTask, notes: e.target.value })
                }
                className="w-full rounded-xl bg-slate-950/60 border border-white/20 p-2.5 text-white"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingTask(null)}
                className="btn-pill-secondary px-4 py-1.5 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={saveTaskEdit}
                className="btn-pill-primary px-5 py-1.5 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
