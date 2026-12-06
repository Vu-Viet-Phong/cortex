"""Knowledge Graph construction with explicit [[WikiLink]] edges and AI semantic links."""
from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def compute_related_pages(
    pages: list[dict[str, Any]],
    target_page_id: int,
    top_k: int = 4,
) -> list[dict[str, Any]]:
    """Find semantically related pages for a given page via TF-IDF cosine similarity."""
    if len(pages) < 2:
        return []
    docs = [f"{p['title']}\n{p.get('content_text', '')}" for p in pages]
    idx_map = {p["id"]: i for i, p in enumerate(pages)}
    if target_page_id not in idx_map:
        return []

    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=1200)
    mat = vec.fit_transform(docs)
    t_idx = idx_map[target_page_id]
    sims = cosine_similarity(mat[t_idx], mat).ravel()

    ranked = []
    for i, sim in enumerate(sims):
        p = pages[i]
        if p["id"] == target_page_id or sim < 0.08:
            continue
        ranked.append(
            {
                "id": p["id"],
                "title": p["title"],
                "icon": p["icon"],
                "tags": p.get("tags", []),
                "similarity": round(float(sim), 3),
            }
        )
    ranked.sort(key=lambda x: x["similarity"], reverse=True)
    return ranked[:top_k]


def build_knowledge_graph(
    pages: list[dict[str, Any]],
    explicit_links: list[tuple[int, int]],
    semantic_threshold: float = 0.22,
) -> dict[str, Any]:
    """Build Knowledge Graph nodes + explicit [[WikiLink]] edges + AI suggested edges."""
    if not pages:
        return {"nodes": [], "edges": [], "stats": {"node_count": 0, "explicit_edges": 0, "semantic_edges": 0}}

    explicit_set = {(src, dst) for src, dst in explicit_links}
    undirected_explicit = {tuple(sorted((src, dst))) for src, dst in explicit_links}

    degree: dict[int, int] = {p["id"]: 0 for p in pages}
    edges: list[dict[str, Any]] = []

    for src, dst in explicit_set:
        if src in degree and dst in degree:
            degree[src] += 1
            degree[dst] += 1
            edges.append(
                {
                    "source": str(src),
                    "target": str(dst),
                    "kind": "wikilink",
                    "weight": 1.0,
                }
            )

    semantic_count = 0
    if len(pages) >= 2:
        docs = [f"{p['title']}\n{p.get('content_text', '')}" for p in pages]
        vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=1200)
        mat = vec.fit_transform(docs)
        sim_mat = cosine_similarity(mat)
        for i in range(len(pages)):
            for j in range(i + 1, len(pages)):
                sim = float(sim_mat[i, j])
                pair = tuple(sorted((pages[i]["id"], pages[j]["id"])))
                if sim >= semantic_threshold and pair not in undirected_explicit:
                    semantic_count += 1
                    degree[pages[i]["id"]] += 1
                    degree[pages[j]["id"]] += 1
                    edges.append(
                        {
                            "source": str(pages[i]["id"]),
                            "target": str(pages[j]["id"]),
                            "kind": "semantic",
                            "weight": round(sim, 3),
                        }
                    )

    nodes = []
    for p in pages:
        tags = p.get("tags", [])
        primary_tag = tags[0] if tags else "general"
        nodes.append(
            {
                "id": str(p["id"]),
                "page_id": p["id"],
                "title": p["title"],
                "icon": p["icon"],
                "category": primary_tag,
                "tags": tags,
                "degree": degree.get(p["id"], 0),
                "word_count": p.get("word_count", len(p.get("content_text", "").split())),
            }
        )

    return {
        "nodes": nodes,
        "edges": edges,
        "stats": {
            "node_count": len(nodes),
            "explicit_edges": len(explicit_set),
            "semantic_edges": semantic_count,
        },
    }
