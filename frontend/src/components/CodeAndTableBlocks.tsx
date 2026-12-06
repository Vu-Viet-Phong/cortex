"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Plus, RotateCcw, Trash2, WrapText, X } from "lucide-react";
import type { BlockItem } from "@/lib/types";

const CODE_LANGUAGES = [
  "python",
  "typescript",
  "javascript",
  "sql",
  "bash",
  "json",
  "markdown",
  "text",
];

const TOKEN_REGEX =
  /(#[^\n]*|\/\/[^\n]*|--[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(@[a-zA-Z_]\w*)|(\b(?:True|False|None|true|false|null|undefined|NaN|\d+(?:\.\d+)?)\b)|(\b(?:def|class|return|import|from|as|if|elif|else|for|while|break|continue|with|try|except|finally|raise|async|await|lambda|yield|pass|in|is|not|and|or|const|let|var|function|export|default|interface|type|extends|implements|new|throw|catch|SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|ON|GROUP|BY|ORDER|LIMIT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|INDEX|ALTER|CASE|WHEN|THEN|END|select|from|where|join|group|by|order|limit|insert|into|values|update|set|delete|create|table|index)\b)|(\b[a-zA-Z_]\w*(?=\s*\())|([{}()[\]=<>!+\-*/%&|.:,]+)/g;

function highlightCodeLine(code: string) {
  const parts: Array<{ text: string; cls: string }> = [];
  let lastIndex = 0;
  TOKEN_REGEX.lastIndex = 0;

  let m: RegExpExecArray | null;
  while ((m = TOKEN_REGEX.exec(code)) !== null) {
    if (m.index > lastIndex) {
      parts.push({ text: code.slice(lastIndex, m.index), cls: "text-slate-100" });
    }
    const [full, comment, str, decorator, numBool, kw, fn, op] = m;
    let cls = "text-slate-100";
    if (comment) cls = "text-slate-400 italic";
    else if (str) cls = "text-emerald-300";
    else if (decorator) cls = "text-amber-200";
    else if (numBool) cls = "text-amber-300";
    else if (kw) cls = "text-violet-300 font-medium";
    else if (fn) cls = "text-sky-300";
    else if (op) cls = "text-cyan-200/80";

    parts.push({ text: full, cls });
    lastIndex = m.index + full.length;
  }
  if (lastIndex < code.length) {
    parts.push({ text: code.slice(lastIndex), cls: "text-slate-100" });
  }
  return parts;
}

export function HighlightedCodeBlock({
  block,
  inputRef,
  onFocus,
  onChange,
  onLanguageChange,
  onEscape,
  onRemove,
}: {
  block: BlockItem;
  inputRef: (el: HTMLTextAreaElement | null) => void;
  onFocus: () => void;
  onChange: (val: string) => void;
  onLanguageChange: (lang: string) => void;
  onEscape: () => void;
  onRemove: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [wrap, setWrap] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);

  const code = block.content || "";
  const lines = useMemo(() => code.split("\n"), [code]);
  const tokens = useMemo(() => highlightCodeLine(code), [code]);

  const syncScroll = () => {
    if (textareaRef.current && preRef.current) {
      preRef.current.scrollLeft = textareaRef.current.scrollLeft;
      preRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  return (
    <div className="cortex-code-card rounded-2xl overflow-hidden border border-white/15 bg-[#0b1120] shadow-[0_14px_32px_rgba(3,7,18,0.55)]">
      {/* IDE Header Bar */}
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#11192e] border-b border-white/10 text-[11px]">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]/85" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]/85" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]/85" />
          </div>
          <select
            value={block.language || "python"}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="rounded-full bg-white/10 hover:bg-white/15 border border-white/15 px-2.5 py-0.5 text-[11px] font-mono text-sky-200 focus:outline-none cursor-pointer"
          >
            {CODE_LANGUAGES.map((lang) => (
              <option key={lang} value={lang} className="bg-slate-900 text-white">
                {lang}
              </option>
            ))}
          </select>
          <span className="text-[10px] font-mono text-slate-400">
            {lines.length} {lines.length === 1 ? "line" : "lines"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWrap((w) => !w)}
            title="Toggle line wrap"
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 border cursor-pointer transition ${
              wrap
                ? "bg-sky-500/20 border-sky-300/35 text-sky-200"
                : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            <WrapText className="w-3 h-3" />
            Wrap
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-0.5 text-slate-200 cursor-pointer transition"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" /> Copied
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" /> Copy
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onRemove}
            title="Delete Code Block"
            className="inline-flex items-center justify-center rounded-full p-1 text-rose-300 hover:bg-rose-500/20 cursor-pointer transition"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Line Numbers + Syntax Highlighted Overlay */}
      <div className="flex items-stretch font-mono text-[13px] leading-6">
        <div
          aria-hidden="true"
          className="select-none py-3 px-2.5 text-right text-[11px] leading-6 text-slate-500 bg-[#0d1527] border-r border-white/10 min-w-[2.4rem]"
        >
          {lines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>

        <div className="relative flex-1 min-w-0">
          <pre
            ref={preRef}
            aria-hidden="true"
            className={`m-0 px-3.5 py-3 font-mono text-[13px] leading-6 min-h-[3.5rem] pointer-events-none ${
              wrap ? "whitespace-pre-wrap break-words" : "whitespace-pre overflow-x-hidden"
            }`}
          >
            {code.length === 0 ? (
              <span className="text-slate-500">// Write or paste code snippet...</span>
            ) : (
              tokens.map((tok, i) => (
                <span key={i} className={tok.cls}>
                  {tok.text}
                </span>
              ))
            )}
            {"\n"}
          </pre>

          <textarea
            ref={(el) => {
              textareaRef.current = el;
              inputRef(el);
            }}
            value={code}
            spellCheck={false}
            onFocus={onFocus}
            onScroll={syncScroll}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                onEscape();
                return;
              }
              if (e.key === "Backspace" && code === "") {
                e.preventDefault();
                onRemove();
                return;
              }
              if (e.key === "Tab") {
                e.preventDefault();
                const el = e.currentTarget;
                const start = el.selectionStart ?? code.length;
                const end = el.selectionEnd ?? code.length;
                const next = code.slice(0, start) + "  " + code.slice(end);
                onChange(next);
                setTimeout(() => {
                  el.setSelectionRange(start + 2, start + 2);
                }, 0);
              }
            }}
            className={`absolute inset-0 w-full h-full resize-none bg-transparent px-3.5 py-3 font-mono text-[13px] leading-6 text-transparent caret-sky-400 selection:bg-sky-500/30 focus:outline-none ${
              wrap ? "whitespace-pre-wrap break-words overflow-hidden" : "whitespace-pre overflow-x-auto overflow-y-hidden"
            }`}
          />
        </div>
      </div>
    </div>
  );
}

const DEFAULT_COL_WIDTH = 175;
const DEFAULT_HEADER_HEIGHT = 42;
const DEFAULT_ROW_HEIGHT = 46;

export function ResizableTableBlock({
  block,
  onUpdate,
  onRemoveTable,
}: {
  block: BlockItem;
  onUpdate: (patch: Partial<BlockItem>) => void;
  onRemoveTable: () => void;
}) {
  const rows = block.rows && block.rows.length > 0 ? block.rows : [["Column 1", "Column 2", "Column 3"]];
  const numCols = Math.max(1, rows[0]?.length || 1);

  const normalizedColWidths = useMemo(
    () =>
      Array.from({ length: numCols }, (_, i) =>
        Math.max(85, Math.min(620, block.col_widths?.[i] ?? DEFAULT_COL_WIDTH))
      ),
    [block.col_widths, numCols]
  );

  const normalizedRowHeights = useMemo(
    () =>
      Array.from({ length: rows.length }, (_, i) =>
        Math.max(
          34,
          Math.min(360, block.row_heights?.[i] ?? (i === 0 ? DEFAULT_HEADER_HEIGHT : DEFAULT_ROW_HEIGHT))
        )
      ),
    [block.row_heights, rows.length]
  );

  const [colWidths, setColWidths] = useState<number[]>(normalizedColWidths);
  const [rowHeights, setRowHeights] = useState<number[]>(normalizedRowHeights);
  const [resizeLabel, setResizeLabel] = useState<string | null>(null);

  useEffect(() => {
    setColWidths(normalizedColWidths);
  }, [normalizedColWidths]);

  useEffect(() => {
    setRowHeights(normalizedRowHeights);
  }, [normalizedRowHeights]);

  const startColResize = (colIdx: number, startX: number) => {
    const base = colWidths[colIdx] ?? DEFAULT_COL_WIDTH;
    let latest = [...colWidths];

    const onMove = (ev: PointerEvent) => {
      const nextW = Math.max(85, Math.min(620, Math.round(base + (ev.clientX - startX))));
      latest = latest.map((w, i) => (i === colIdx ? nextW : w));
      setColWidths(latest);
      setResizeLabel(`Col ${colIdx + 1}: ${nextW}px`);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setResizeLabel(null);
      onUpdate({ col_widths: latest });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const startRowResize = (rowIdx: number, startY: number) => {
    const base = rowHeights[rowIdx] ?? DEFAULT_ROW_HEIGHT;
    let latest = [...rowHeights];

    const onMove = (ev: PointerEvent) => {
      const nextH = Math.max(34, Math.min(360, Math.round(base + (ev.clientY - startY))));
      latest = latest.map((h, i) => (i === rowIdx ? nextH : h));
      setRowHeights(latest);
      setResizeLabel(`Row ${rowIdx + 1}: ${nextH}px`);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setResizeLabel(null);
      onUpdate({ row_heights: latest });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const updateCell = (rIdx: number, cIdx: number, val: string) => {
    const nextRows = rows.map((r, ri) =>
      ri === rIdx ? r.map((c, ci) => (ci === cIdx ? val : c)) : r
    );
    onUpdate({ rows: nextRows });
  };

  const addRow = () => {
    const nextRows = [...rows, Array(numCols).fill("")];
    const nextHeights = [...rowHeights, DEFAULT_ROW_HEIGHT];
    onUpdate({ rows: nextRows, row_heights: nextHeights });
  };

  const deleteRow = (rIdx: number) => {
    if (rows.length <= 1) return;
    onUpdate({
      rows: rows.filter((_, i) => i !== rIdx),
      row_heights: rowHeights.filter((_, i) => i !== rIdx),
    });
  };

  const addColumn = () => {
    const nextRows = rows.map((r, ri) => [...r, ri === 0 ? `Col ${r.length + 1}` : ""]);
    const nextWidths = [...colWidths, DEFAULT_COL_WIDTH];
    onUpdate({ rows: nextRows, col_widths: nextWidths });
  };

  const deleteColumn = (cIdx: number) => {
    if (numCols <= 1) return;
    onUpdate({
      rows: rows.map((r) => r.filter((_, ci) => ci !== cIdx)),
      col_widths: colWidths.filter((_, ci) => ci !== cIdx),
    });
  };

  const resetSizes = () => {
    const w = Array(numCols).fill(DEFAULT_COL_WIDTH);
    const h = rows.map((_, i) => (i === 0 ? DEFAULT_HEADER_HEIGHT : DEFAULT_ROW_HEIGHT));
    setColWidths(w);
    setRowHeights(h);
    onUpdate({ col_widths: w, row_heights: h });
  };

  return (
    <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-3 space-y-2.5">
      <div className="overflow-x-auto pb-1">
        <table className="table-fixed border-collapse text-xs">
          <colgroup>
            <col style={{ width: "26px" }} />
            {colWidths.map((w, ci) => (
              <col key={ci} style={{ width: `${w}px` }} />
            ))}
          </colgroup>
          <tbody>
            {rows.map((row, rIdx) => {
              const h = rowHeights[rIdx] ?? DEFAULT_ROW_HEIGHT;
              return (
                <tr
                  key={rIdx}
                  style={{ height: `${h}px` }}
                  className={`group/row relative ${
                    rIdx === 0 ? "bg-white/10 font-semibold" : "border-t border-white/10"
                  }`}
                >
                  {/* Left Row Gutter + Row Height Resize Trigger */}
                  <td className="relative p-0 text-center align-middle border-r border-white/10 select-none">
                    <span className="text-[10px] text-slate-500 group-hover/row:hidden">
                      {rIdx + 1}
                    </span>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteRow(rIdx)}
                        title="Delete row"
                        className="hidden group-hover/row:inline-flex items-center justify-center text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    <div
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        startRowResize(rIdx, e.clientY);
                      }}
                      title="Drag vertically to resize row height"
                      className="absolute left-0 right-0 -bottom-1 h-2.5 cursor-row-resize z-20 hover:bg-sky-400/50 transition"
                    />
                  </td>

                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="group/cell relative p-0 border-r border-white/10 last:border-r-0 align-top"
                    >
                      <textarea
                        value={cell}
                        onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                        style={{ height: `${h}px` }}
                        className={`w-full resize-none bg-transparent px-2.5 py-2 text-xs leading-snug focus:outline-none focus:bg-white/5 ${
                          rIdx === 0 ? "font-semibold text-white" : "text-slate-100"
                        }`}
                      />

                      {/* Delete Column button on header */}
                      {rIdx === 0 && numCols > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteColumn(cIdx)}
                          title="Delete column"
                          className="opacity-0 group-hover/cell:opacity-100 absolute top-1 right-2 p-0.5 rounded bg-slate-900/80 text-rose-300 hover:text-rose-200 cursor-pointer transition z-10"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      )}

                      {/* Right Edge Column Width Resize Handle */}
                      <div
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          startColResize(cIdx, e.clientX);
                        }}
                        title="Drag horizontally to resize column width"
                        className="absolute top-0 bottom-0 -right-1 w-2.5 cursor-col-resize z-20 hover:bg-sky-400/55 active:bg-sky-400 transition"
                      />

                      {/* Bottom Edge Row Height Resize Handle across cells */}
                      <div
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          startRowResize(rIdx, e.clientY);
                        }}
                        title="Drag vertically to resize row height"
                        className="absolute left-0 right-0 -bottom-1 h-2 cursor-row-resize z-10 hover:bg-sky-400/45 transition"
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Table Controls Bar */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-0.5 cursor-pointer"
        >
          <Plus className="w-3 h-3" /> Row
        </button>
        <button
          type="button"
          onClick={addColumn}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-0.5 cursor-pointer"
        >
          <Plus className="w-3 h-3" /> Column
        </button>
        <button
          type="button"
          onClick={resetSizes}
          title="Reset column widths & row heights"
          className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-0.5 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" /> Reset Sizes
        </button>

        <span className="text-[10px] text-sky-300 font-mono">
          {resizeLabel || "Drag cell borders to resize columns & rows"}
        </span>

        <button
          type="button"
          onClick={onRemoveTable}
          className="ml-auto inline-flex items-center gap-1 text-rose-300 hover:underline cursor-pointer"
        >
          <Trash2 className="w-3 h-3" /> Delete Table
        </button>
      </div>
    </div>
  );
}
