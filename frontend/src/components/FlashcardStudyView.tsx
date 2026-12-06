"use client";

import { useEffect, useState } from "react";
import {
  Brain,
  CheckCircle2,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  createFlashcard,
  deleteFlashcard,
  fetchFlashcards,
  generateFlashcardsFromPage,
  reviewFlashcard,
} from "@/lib/api";
import type { FlashcardItem, PageDetail } from "@/lib/types";

interface FlashcardStudyViewProps {
  pages: PageDetail[];
}

export function FlashcardStudyView({ pages }: FlashcardStudyViewProps) {
  const [cards, setCards] = useState<FlashcardItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [selectedPageId, setSelectedPageId] = useState<number>(
    pages[0]?.id || 1
  );
  const [newQ, setNewQ] = useState("");
  const [newA, setNewA] = useState("");
  const [busy, setBusy] = useState(false);

  const loadCards = async () => {
    const list = await fetchFlashcards();
    setCards(list);
    setIdx((prev) => (list.length === 0 ? 0 : Math.min(prev, list.length - 1)));
  };

  useEffect(() => {
    loadCards();
  }, []);

  const current = cards[idx] || null;

  const handleRate = async (rating: "again" | "hard" | "good" | "easy") => {
    if (!current) return;
    await reviewFlashcard(current.id, rating);
    setFlipped(false);
    await loadCards();
    setIdx((prev) => (cards.length > 1 ? (prev + 1) % cards.length : 0));
  };

  const handleGenerate = async () => {
    if (!selectedPageId) return;
    setBusy(true);
    try {
      await generateFlashcardsFromPage(selectedPageId);
      await loadCards();
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQ.trim() || !newA.trim()) return;
    setBusy(true);
    try {
      await createFlashcard({ question: newQ, answer: newA });
      setNewQ("");
      setNewA("");
      await loadCards();
    } finally {
      setBusy(false);
    }
  };

  const masteredCount = cards.filter((c) => c.mastery >= 3).length;

  return (
    <div className="glass-panel flex-1 p-6 space-y-6 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-amber-300" />
            Flashcard Study Mode (Spaced Repetition)
          </h2>
          <p className="text-xs text-slate-300">
            Active recall deck auto-generated from your Second Brain notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={selectedPageId}
            onChange={(e) => setSelectedPageId(Number(e.target.value))}
            className="rounded-full bg-slate-950/55 border border-white/20 px-3 py-1.5 text-white max-w-[220px]"
          >
            {pages.map((p) => (
              <option key={p.id} value={p.id} className="bg-slate-900">
                {p.icon} {p.title}
              </option>
            ))}
          </select>
          <button
            onClick={handleGenerate}
            disabled={busy}
            className="btn-pill-primary inline-flex items-center gap-1.5 px-4 py-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {busy ? "Generating..." : "AI Generate from Note"}
          </button>
        </div>
      </div>

      {/* Mastery Stats */}
      <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto text-center">
        <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-3">
          <div className="text-[11px] text-slate-300">Total Cards</div>
          <div className="text-xl font-bold text-white">{cards.length}</div>
        </div>
        <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-3">
          <div className="text-[11px] text-slate-300">Mastered (Lvl 3+)</div>
          <div className="text-xl font-bold text-emerald-400">
            {masteredCount}
          </div>
        </div>
        <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-3">
          <div className="text-[11px] text-slate-300">Current Card</div>
          <div className="text-xl font-bold text-sky-300">
            {cards.length > 0 ? `${idx + 1} / ${cards.length}` : "0 / 0"}
          </div>
        </div>
      </div>

      {/* Interactive Study Card */}
      {current ? (
        <div className="max-w-2xl mx-auto space-y-4">
          <div
            onClick={() => setFlipped((f) => !f)}
            className="rounded-3xl bg-gradient-to-br from-slate-900/90 via-indigo-950/70 to-slate-900/90 border border-white/25 p-8 min-h-[240px] flex flex-col justify-between cursor-pointer shadow-2xl hover:border-white/45 transition"
          >
            <div className="flex items-center justify-between text-[11px] text-slate-300">
              <span className="rounded-full bg-white/10 px-3 py-0.5">
                {current.page_title}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <CheckCircle2 className="w-3.5 h-3.5" /> Mastery:{" "}
                {current.mastery}/5
              </span>
            </div>

            <div className="py-6 text-center space-y-3">
              <div className="text-[10px] uppercase tracking-widest text-sky-300 font-semibold">
                {flipped ? "Answer" : "Question — Click to Reveal"}
              </div>
              <div className="text-lg font-semibold text-white leading-relaxed">
                {flipped ? current.answer : current.question}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <RotateCw className="w-3 h-3" /> Click card to flip
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteFlashcard(current.id).then(loadCards);
                }}
                className="text-rose-300 hover:text-rose-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Rating Controls */}
          <div className="grid grid-cols-4 gap-2.5 text-xs">
            {[
              { id: "again", label: "Again (Reset)", cls: "border-rose-400/40 bg-rose-500/20 text-rose-100" },
              { id: "hard", label: "Hard", cls: "border-amber-400/40 bg-amber-500/20 text-amber-100" },
              { id: "good", label: "Good (+1)", cls: "border-sky-400/40 bg-sky-500/20 text-sky-100" },
              { id: "easy", label: "Easy (+2)", cls: "border-emerald-400/40 bg-emerald-500/20 text-emerald-100" },
            ].map((btn) => (
              <button
                key={btn.id}
                onClick={() =>
                  handleRate(btn.id as "again" | "hard" | "good" | "easy")
                }
                className={`rounded-full border py-2.5 font-semibold cursor-pointer hover:brightness-110 transition ${btn.cls}`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center text-sm text-slate-300 py-12">
          No flashcards yet. Generate from any note above or add one below!
        </div>
      )}

      {/* Quick Add Card */}
      <form
        onSubmit={handleCreate}
        className="max-w-2xl mx-auto rounded-2xl bg-slate-950/40 border border-white/15 p-4 space-y-2.5 text-xs"
      >
        <div className="font-semibold text-white">Add Custom Flashcard</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            value={newQ}
            onChange={(e) => setNewQ(e.target.value)}
            placeholder="Question..."
            className="rounded-full bg-slate-950/60 border border-white/20 px-3.5 py-2 text-white"
          />
          <input
            value={newA}
            onChange={(e) => setNewA(e.target.value)}
            placeholder="Answer..."
            className="rounded-full bg-slate-950/60 border border-white/20 px-3.5 py-2 text-white"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="btn-pill-secondary inline-flex items-center gap-1.5 px-4 py-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Card
          </button>
        </div>
      </form>
    </div>
  );
}
