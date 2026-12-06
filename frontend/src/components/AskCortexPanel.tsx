"use client";

import { useState } from "react";
import { ArrowUpRight, Bot, Send, Sparkles, User } from "lucide-react";
import { streamCortexRag } from "@/lib/api";
import type { RagCitation } from "@/lib/types";

interface AskCortexPanelProps {
  onOpenPage: (pageId: number) => void;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  mode?: string;
  citations?: RagCitation[];
}

const STARTER_PROMPTS = [
  "What is the difference between covariate drift and real concept drift?",
  "How does ADWIN compare to Champion-Challenger retraining?",
  "Summarize my FastAPI & SQL optimization best practices",
  "Giải thích cách hoạt động của Hybrid RAG trong Cortex",
];

function renderInlineMarkdown(text: string) {
  return text.split("\n").map((line, lIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <p key={lIdx} className={line.trim() ? "mb-1.5 last:mb-0" : "h-2"}>
        {parts.map((part, pIdx) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return (
              <strong key={pIdx} className="font-semibold text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith("*") && part.endsWith("*")) {
            return (
              <em key={pIdx} className="italic text-sky-200">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <span key={pIdx}>{part}</span>;
        })}
      </p>
    );
  });
}

export function AskCortexPanel({ onOpenPage }: AskCortexPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const sendQuestion = async (q?: string) => {
    const query = (q ?? input).trim();
    if (!query || loading) return;
    if (!q) setInput("");

    setMessages((prev) => [
      ...prev,
      { role: "user", text: query },
      { role: "assistant", text: "", mode: "streaming..." },
    ]);
    setLoading(true);
    try {
      await streamCortexRag(query, 4, {
        onCitations: (citations, mode) => {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last?.role === "assistant") {
              copy[copy.length - 1] = { ...last, citations, mode };
            }
            return copy;
          });
        },
        onChunk: (delta) => {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last?.role === "assistant") {
              copy[copy.length - 1] = { ...last, text: last.text + delta };
            }
            return copy;
          });
        },
        onDone: (mode) => {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last?.role === "assistant") {
              copy[copy.length - 1] = { ...last, mode };
            }
            return copy;
          });
        },
      });
    } catch (e) {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: "assistant",
          text: e instanceof Error ? e.message : "RAG query failed.",
        };
        return copy;
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel flex-1 p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-300" />
            Ask Cortex — Streaming Hybrid RAG
          </h2>
          <p className="text-xs text-slate-300">
            Searches every block using a cached TF-IDF + SVD index (with optional Gemini/OpenAI synthesis).
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 min-h-[380px]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-10">
            <div className="h-12 w-12 rounded-full bg-sky-400/20 border border-sky-300/35 flex items-center justify-center">
              <Bot className="w-6 h-6 text-sky-300" />
            </div>
            <div className="space-y-1 max-w-md">
              <div className="text-sm font-semibold text-white">
                Query your entire Second Brain
              </div>
              <p className="text-xs text-slate-300">
                Answers stream directly with clickable source citations.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
              {STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp}
                  onClick={() => sendQuestion(sp)}
                  className="rounded-full bg-slate-950/40 border border-white/15 hover:border-sky-300/45 px-3.5 py-1.5 text-xs text-slate-200 hover:text-white transition cursor-pointer"
                >
                  {sp}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${
                m.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {m.role === "assistant" && (
                <div className="h-7 w-7 rounded-full bg-sky-400/20 border border-sky-300/35 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="w-4 h-4 text-sky-300" />
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-xs leading-relaxed space-y-2.5 ${
                  m.role === "user"
                    ? "bg-white/90 text-slate-900 font-medium"
                    : "bg-slate-950/45 border border-white/15 text-slate-100"
                }`}
              >
                {m.mode && (
                  <div className="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">
                    Engine: {m.mode}
                  </div>
                )}

                <div>
                  {m.role === "assistant"
                    ? renderInlineMarkdown(m.text || "Retrieving note context...")
                    : m.text}
                </div>

                {m.citations && m.citations.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      Sources
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {m.citations.map((c, cIdx) => (
                        <button
                          key={`${c.page_id}-${cIdx}`}
                          onClick={() => onOpenPage(c.page_id)}
                          className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 hover:border-sky-300/50 px-2.5 py-1 text-[11px] text-sky-100 cursor-pointer transition"
                        >
                          <span>[{cIdx + 1}]</span>
                          <span>{c.icon}</span>
                          <span>{c.page_title}</span>
                          <ArrowUpRight className="w-3 h-3 opacity-70" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {m.role === "user" && (
                <div className="h-7 w-7 rounded-full bg-white/20 flex items-center justify-center shrink-0 mt-1">
                  <User className="w-4 h-4 text-white" />
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion();
        }}
        className="flex items-center gap-2 pt-2 border-t border-white/10"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything across your notes (English or Tiếng Việt)..."
          className="flex-1 rounded-full bg-slate-950/50 border border-white/20 px-4 py-2.5 text-xs text-white focus:outline-none focus:border-sky-300/60"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="btn-pill-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          {loading ? "Streaming..." : "Ask"}
        </button>
      </form>
    </div>
  );
}
