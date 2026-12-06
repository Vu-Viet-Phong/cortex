"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Search, Settings, UploadCloud, X } from "lucide-react";
import {
  fetchSettings,
  importFileNote,
  importTextNote,
  saveSettings,
  searchNotes,
} from "@/lib/api";
import type { AppSettings, PageDetail, SearchHit } from "@/lib/types";

export function CommandPaletteModal({
  open,
  onClose,
  onSelectPage,
}: {
  open: boolean;
  onClose: () => void;
  onSelectPage: (pageId: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      searchNotes(query).then(setResults);
    }, 150);
    return () => clearTimeout(t);
  }, [open, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-slate-950/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="popover-solid w-full max-w-xl p-4 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-white/15 pb-2.5">
          <Search className="w-4 h-4 text-sky-300" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Semantic search across all notes, headings, and blocks..."
            className="flex-1 bg-transparent text-sm text-white focus:outline-none"
          />
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto space-y-1.5">
          {results.map((r, i) => (
            <button
              key={`${r.page_id}-${i}`}
              onClick={() => {
                onSelectPage(r.page_id);
                onClose();
              }}
              className="w-full text-left rounded-xl p-2.5 hover:bg-white/10 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span>
                  {r.icon} {r.page_title}
                </span>
                <span className="text-[10px] text-sky-300 font-normal">
                  {r.section}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 line-clamp-2 mt-0.5">
                {r.snippet}
              </div>
            </button>
          ))}
          {results.length === 0 && (
            <div className="py-6 text-center text-xs text-slate-400">
              No matching notes found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ConfirmDeleteModal({
  page,
  onCancel,
  onConfirm,
}: {
  page: PageDetail | null;
  onCancel: () => void;
  onConfirm: (pageId: number) => void;
}) {
  if (!page) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="popover-solid w-full max-w-sm p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
          <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
          Move page to Trash?
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-white">
            {page.icon} {page.title}
          </strong>{" "}
          will be moved to Trash. You can restore it anytime from the Trash view.
        </p>
        <div className="flex justify-end gap-2 text-xs">
          <button
            onClick={onCancel}
            className="btn-pill-secondary px-4 py-1.5 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(page.id)}
            className="rounded-full bg-rose-500/85 hover:bg-rose-500 text-white font-semibold px-4 py-1.5 cursor-pointer"
          >
            Move to Trash
          </button>
        </div>
      </div>
    </div>
  );
}

export function ImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (page: PageDetail) => void;
}) {
  const [title, setTitle] = useState("");
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleUploadFile = async () => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const page = await importFileNote(file);
      onImported(page);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "File import failed");
    } finally {
      setBusy(false);
    }
  };

  const handleImportText = async () => {
    if (!title.trim() || !rawText.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const page = await importTextNote({ title, raw_text: rawText });
      onImported(page);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Text import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="popover-solid w-full max-w-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-semibold text-white">
            <UploadCloud className="w-5 h-5 text-sky-300" />
            Import PDF, Markdown, or Text
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 space-y-2.5">
          <div className="text-xs font-semibold text-white">
            Option A — Upload .PDF / .MD / .TXT (max 15 MB, auto-summarized)
          </div>
          <div className="flex items-center gap-2">
            <input
              type="file"
              accept=".pdf,.md,.txt"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="flex-1 text-xs text-slate-200 file:mr-3 file:rounded-full file:border-0 file:bg-white/90 file:px-3 file:py-1 file:text-slate-900 file:font-semibold"
            />
            <button
              disabled={!file || busy}
              onClick={handleUploadFile}
              className="btn-pill-primary px-4 py-1.5 text-xs disabled:opacity-50 cursor-pointer"
            >
              Import File
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-950/40 border border-white/15 p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-white">
            Option B — Paste Markdown / Raw Notes
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Page title..."
            className="w-full rounded-full bg-slate-950/50 border border-white/20 px-3.5 py-1.5 text-white"
          />
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="# Heading&#10;- Bullet point&#10;- [ ] Todo item"
            className="w-full rounded-2xl bg-slate-950/50 border border-white/20 p-3 text-white"
          />
          <div className="flex justify-end">
            <button
              disabled={!title.trim() || !rawText.trim() || busy}
              onClick={handleImportText}
              className="btn-pill-secondary px-4 py-1.5 text-xs disabled:opacity-50 cursor-pointer"
            >
              Create Page from Text
            </button>
          </div>
        </div>

        {err && <div className="text-xs text-rose-300">{err}</div>}
      </div>
    </div>
  );
}

export function SettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [provider, setProvider] = useState<"local" | "gemini" | "openai">("local");
  const [modelName, setModelName] = useState("gemini-2.5-flash");
  const [apiKey, setApiKey] = useState("");
  const [cortexToken, setCortexToken] = useState("");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (typeof window !== "undefined") {
      setCortexToken(window.localStorage.getItem("cortex_api_token") || "");
    }
    fetchSettings().then((s) => {
      setSettings(s);
      setProvider(s.provider);
      setModelName(s.model_name);
      setApiKey("");
      setSavedMsg(null);
    });
  }, [open]);

  if (!open) return null;

  const handleSave = async () => {
    if (typeof window !== "undefined") {
      if (cortexToken.trim()) {
        window.localStorage.setItem("cortex_api_token", cortexToken.trim());
      } else {
        window.localStorage.removeItem("cortex_api_token");
      }
    }
    const updated = await saveSettings({
      provider,
      model_name: modelName,
      api_key: apiKey ? apiKey : undefined,
    });
    setSettings(updated);
    setApiKey("");
    setSavedMsg("Settings encrypted & saved locally!");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="popover-solid w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-semibold text-white">
            <Settings className="w-5 h-5 text-sky-300" />
            Hybrid AI &amp; Security Settings
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="text-slate-200 font-medium">Synthesis Provider</span>
            <select
              value={provider}
              onChange={(e) => {
                const p = e.target.value as "local" | "gemini" | "openai";
                setProvider(p);
                if (p === "gemini") setModelName("gemini-2.5-flash");
                if (p === "openai") setModelName("gpt-4o-mini");
              }}
              className="w-full rounded-full bg-slate-950/55 border border-white/20 px-3.5 py-2 text-white"
            >
              <option value="local" className="bg-slate-900">
                Local Offline RAG (Free, Zero API Key)
              </option>
              <option value="gemini" className="bg-slate-900">
                Google Gemini API (Encrypted Key, Header Auth)
              </option>
              <option value="openai" className="bg-slate-900">
                OpenAI API (Encrypted Key, Bearer Auth)
              </option>
            </select>
          </label>

          {provider !== "local" && (
            <>
              <label className="block space-y-1">
                <span className="text-slate-200 font-medium">Model Name</span>
                <input
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="w-full rounded-full bg-slate-950/55 border border-white/20 px-3.5 py-2 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-200 font-medium">
                  API Key (encrypted with Fernet){" "}
                  {settings?.has_api_key && (
                    <span className="text-emerald-300">
                      (Saved: {settings.api_key_masked})
                    </span>
                  )}
                </span>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Leave blank to keep existing key"
                  className="w-full rounded-full bg-slate-950/55 border border-white/20 px-3.5 py-2 text-white"
                />
              </label>
            </>
          )}

          <label className="block space-y-1 pt-2 border-t border-white/10">
            <span className="text-slate-200 font-medium">
              Optional Backend API Token (X-Cortex-Token)
            </span>
            <input
              type="password"
              value={cortexToken}
              onChange={(e) => setCortexToken(e.target.value)}
              placeholder="Only needed if CORTEX_API_TOKEN env var is set"
              className="w-full rounded-full bg-slate-950/55 border border-white/20 px-3.5 py-2 text-white"
            />
          </label>
        </div>

        {savedMsg && <div className="text-xs text-emerald-300">{savedMsg}</div>}

        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="btn-pill-secondary px-4 py-1.5 text-xs cursor-pointer">
            Close
          </button>
          <button onClick={handleSave} className="btn-pill-primary px-5 py-1.5 text-xs cursor-pointer">
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
