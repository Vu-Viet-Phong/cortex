"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, KanbanSquare, Plus } from "lucide-react";
import type { DatabaseTaskItem, PageDetail } from "@/lib/types";

interface CalendarViewProps {
  pages: PageDetail[];
  onOpenPage: (pageId: number) => void;
  onOpenDailyDate: (dateStr: string) => void;
}

export function CalendarView({
  pages,
  onOpenPage,
  onOpenDailyDate,
}: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const tasksByDate = useMemo(() => {
    const map = new Map<
      string,
      Array<{ pageId: number; pageTitle: string; task: DatabaseTaskItem }>
    >();
    for (const p of pages) {
      if (p.page_type !== "database") continue;
      for (const task of p.database_items || []) {
        if (!task.due_date) continue;
        const arr = map.get(task.due_date) || [];
        arr.push({ pageId: p.id, pageTitle: p.title, task });
        map.set(task.due_date, arr);
      }
    }
    return map;
  }, [pages]);

  const dailyByDate = useMemo(() => {
    const map = new Map<string, PageDetail>();
    for (const p of pages) {
      if (p.page_type !== "daily") continue;
      const m = p.title.match(/(\d{4}-\d{2}-\d{2})/);
      if (m) map.set(m[1], p);
    }
    return map;
  }, [pages]);

  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array(firstDayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="glass-panel flex-1 p-5 flex flex-col gap-4 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-amber-300" />
            Workspace Calendar &amp; Deadlines
          </h2>
          <p className="text-xs text-slate-300">
            Syncs Kanban database due dates with Daily Notes. Click any date to open or create its Daily Note.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="btn-pill-secondary p-2 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="min-w-[130px] text-center font-semibold text-white">
            {monthLabel}
          </span>
          <button
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="btn-pill-secondary p-2 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-slate-300">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2 flex-1 auto-rows-fr">
        {cells.map((day, idx) => {
          if (!day) {
            return (
              <div
                key={`empty-${idx}`}
                className="rounded-xl bg-slate-950/15 border border-white/5 min-h-[88px]"
              />
            );
          }
          const mm = String(month + 1).padStart(2, "0");
          const dd = String(day).padStart(2, "0");
          const dateStr = `${year}-${mm}-${dd}`;
          const dayTasks = tasksByDate.get(dateStr) || [];
          const daily = dailyByDate.get(dateStr);
          const isToday = dateStr === todayStr;

          return (
            <div
              key={dateStr}
              className={`rounded-xl border p-2 min-h-[96px] flex flex-col gap-1 transition ${
                isToday
                  ? "bg-sky-500/15 border-sky-300/45"
                  : "bg-slate-950/35 border-white/10 hover:border-white/25"
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span
                  className={`font-semibold ${
                    isToday ? "text-sky-300" : "text-slate-200"
                  }`}
                >
                  {day}
                </span>
                <button
                  onClick={() =>
                    daily ? onOpenPage(daily.id) : onOpenDailyDate(dateStr)
                  }
                  title={daily ? "Open Daily Note" : "Create Daily Note"}
                  className="text-[10px] text-amber-300 hover:text-amber-200 cursor-pointer inline-flex items-center gap-0.5"
                >
                  {daily ? "📅" : <Plus className="w-3 h-3" />}
                </button>
              </div>

              <div className="space-y-1 overflow-y-auto max-h-20">
                {dayTasks.map((entry) => (
                  <button
                    key={entry.task.id}
                    onClick={() => onOpenPage(entry.pageId)}
                    className={`w-full text-left rounded px-1.5 py-0.5 text-[10px] truncate cursor-pointer flex items-center gap-1 ${
                      entry.task.status === "Done"
                        ? "bg-emerald-500/20 text-emerald-200 line-through"
                        : entry.task.priority === "High"
                        ? "bg-rose-500/20 text-rose-100"
                        : "bg-sky-500/20 text-sky-100"
                    }`}
                  >
                    <KanbanSquare className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{entry.task.title}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
