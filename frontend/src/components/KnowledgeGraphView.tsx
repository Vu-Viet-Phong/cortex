"use client";

import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { Network, Sparkles } from "lucide-react";
import { fetchGraph } from "@/lib/api";
import type { KnowledgeGraphData } from "@/lib/types";

interface KnowledgeGraphViewProps {
  onOpenPage: (pageId: number) => void;
}

const PALETTE = [
  "#38BDF8",
  "#34D399",
  "#FB7185",
  "#FBBF24",
  "#C4B5FD",
  "#F472B6",
];

const escapeHtml = (str: string) =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function KnowledgeGraphView({ onOpenPage }: KnowledgeGraphViewProps) {
  const [graph, setGraph] = useState<KnowledgeGraphData | null>(null);
  const [showSemantic, setShowSemantic] = useState(true);
  const [threshold, setThreshold] = useState(0.22);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    fetchGraph(threshold).then(setGraph);
  }, [threshold]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = chart;

    chart.on("click", (params: unknown) => {
      const p = params as { dataType?: string; data?: { page_id?: number } };
      if (p.dataType === "node" && p.data?.page_id) {
        onOpenPage(p.data.page_id);
      }
    });

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, [onOpenPage]);

  useEffect(() => {
    if (!chartRef.current || !graph) return;
    const categories = Array.from(
      new Set(graph.nodes.map((n) => n.category))
    ).map((name, idx) => ({
      name,
      itemStyle: { color: PALETTE[idx % PALETTE.length] },
    }));
    const catIdxMap = new Map(categories.map((c, idx) => [c.name, idx]));

    const filteredEdges = graph.edges.filter(
      (e) => showSemantic || e.kind === "wikilink"
    );

    chartRef.current.setOption(
      {
        backgroundColor: "transparent",
        tooltip: {
          backgroundColor: "rgba(15, 23, 42, 0.94)",
          borderColor: "rgba(255, 255, 255, 0.25)",
          textStyle: { color: "#F8FAFC", fontSize: 12 },
          formatter: (p: unknown) => {
            const item = p as {
              dataType: string;
              data: {
                icon?: string;
                title?: string;
                degree?: number;
                kind?: string;
                weight?: number;
              };
            };
            if (item.dataType === "node") {
              const safeIcon = escapeHtml(item.data.icon || "📝");
              const safeTitle = escapeHtml(item.data.title || "Untitled");
              return `<b>${safeIcon} ${safeTitle}</b><br/>Connections: ${Number(item.data.degree || 0)}<br/><i>Click to open note</i>`;
            }
            return `${item.data.kind === "wikilink" ? "Explicit [[WikiLink]]" : `AI Semantic Similarity (${Math.round((item.data.weight || 0) * 100)}%)`}`;
          },
        },
        legend: {
          bottom: 8,
          textStyle: { color: "#E2E8F0", fontSize: 11 },
          data: categories.map((c) => c.name),
        },
        series: [
          {
            type: "graph",
            layout: "force",
            roam: true,
            draggable: true,
            categories,
            force: {
              repulsion: 950,
              edgeLength: [150, 240],
              gravity: 0.04,
            },
            label: {
              show: true,
              position: "bottom",
              color: "#F8FAFC",
              fontSize: 12,
              formatter: (p: unknown) => {
                const d = (p as { data: { icon: string; title: string } }).data;
                return `${d.icon} ${d.title}`;
              },
            },
            edgeSymbol: ["none", "arrow"],
            edgeSymbolSize: [4, 7],
            data: graph.nodes.map((n) => ({
              id: n.id,
              page_id: n.page_id,
              title: n.title,
              icon: n.icon,
              degree: n.degree,
              category: catIdxMap.get(n.category) ?? 0,
              symbolSize: Math.max(24, Math.min(54, 22 + n.degree * 5)),
            })),
            links: filteredEdges.map((e) => ({
              source: e.source,
              target: e.target,
              kind: e.kind,
              weight: e.weight,
              lineStyle:
                e.kind === "wikilink"
                  ? { color: "#38BDF8", width: 2.2, curveness: 0.12 }
                  : {
                      color: "#FBBF24",
                      width: 1.4,
                      type: "dashed",
                      opacity: 0.7,
                      curveness: 0.2,
                    },
            })),
          },
        ],
      },
      true
    );
  }, [graph, showSemantic]);

  return (
    <div className="glass-panel flex-1 p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Network className="w-4 h-4 text-emerald-400" />
            Second Brain Knowledge Graph
          </h2>
          <p className="text-xs text-slate-300">
            Solid blue edges = explicit <code>[[WikiLinks]]</code> • Dashed
            amber edges = AI semantic connections. Click any node to open.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {graph && (
            <span className="rounded-full bg-slate-950/40 border border-white/15 px-3 py-1 text-slate-200">
              {graph.stats.node_count} notes • {graph.stats.explicit_edges}{" "}
              links • {graph.stats.semantic_edges} AI edges
            </span>
          )}

          <button
            onClick={() => setShowSemantic((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 cursor-pointer border transition ${
              showSemantic
                ? "bg-amber-400/20 border-amber-300/40 text-amber-100"
                : "bg-slate-950/40 border-white/20 text-slate-300"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Semantic Links: {showSemantic ? "ON" : "OFF"}
          </button>

          <label className="flex items-center gap-2 text-slate-200">
            <span>Similarity:</span>
            <input
              type="range"
              min={0.12}
              max={0.45}
              step={0.02}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </label>
        </div>
      </div>

      <div className="flex-1 min-h-[480px] rounded-2xl bg-slate-950/35 border border-white/10 p-2">
        <div ref={containerRef} className="w-full h-full min-h-[470px]" />
      </div>
    </div>
  );
}
