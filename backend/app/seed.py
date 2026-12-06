"""Starter knowledge base seeded into Cortex on first launch."""
from __future__ import annotations

from .db import NotePage, SessionLocal, create_page, init_db


def seed_initial_notes() -> None:
    """Populate interconnected Second Brain starter notes if workspace is empty."""
    init_db()
    with SessionLocal() as db:
        if db.query(NotePage).count() > 0:
            return

    welcome = create_page(
        title="Welcome to Cortex",
        icon="🧠",
        is_pinned=True,
        tags=["cortex", "guide"],
        blocks=[
            {"id": "w1", "type": "h1", "content": "Your Lightweight AI Second Brain"},
            {
                "id": "w2",
                "type": "callout",
                "content": "Type '/' on any block for Slash Commands (Headings, Todos, Callouts, Code). Type '[[' to link any note like [[Concept Drift & ML Systems]] or [[FastAPI Architecture Notes]].",
            },
            {"id": "w3", "type": "h2", "content": "Core Workflows"},
            {"id": "w4", "type": "todo", "checked": True, "content": "Capture notes with nested sub-pages & #tags"},
            {"id": "w5", "type": "todo", "checked": True, "content": "Explore connections in the Knowledge Graph"},
            {"id": "w6", "type": "todo", "checked": False, "content": "Ask Cortex AI anything grounded in your workspace (Ctrl+K or Ask AI)"},
            {"id": "w7", "type": "paragraph", "content": "Related hubs: [[Concept Drift & ML Systems]], [[FastAPI Architecture Notes]], [[Reading List & Papers]]. #second-brain"},
        ],
    )

    ml_root = create_page(
        title="Concept Drift & ML Systems",
        icon="📡",
        is_pinned=True,
        tags=["ml", "drift", "data-science"],
        blocks=[
            {"id": "m1", "type": "h1", "content": "Monitoring Models in Non-Stationary Streams"},
            {
                "id": "m2",
                "type": "paragraph",
                "content": "Real-world streaming models degrade when data distributions evolve. Covariate drift shifts p(X), while real concept drift alters p(y|X) and directly harms accuracy.",
            },
            {"id": "m3", "type": "h2", "content": "Detection Toolkit"},
            {"id": "m4", "type": "bullet", "content": "Kolmogorov-Smirnov (KS) 2-sample test: compare p-value < 0.05 alongside D-statistic effect size."},
            {"id": "m5", "type": "bullet", "content": "ADWIN & DDM: monitor prediction error streams to detect sudden and gradual concept drift."},
            {"id": "m6", "type": "bullet", "content": "Champion-Challenger shadow testing prevents noisy retraining from degrading production."},
            {
                "id": "m7",
                "type": "paragraph",
                "content": "See implementation notes in [[FastAPI Architecture Notes]] and empirical metrics in [[ELEC2 & FinTech Benchmarks]]. #mlops",
            },
        ],
    )

    create_page(
        title="ELEC2 & FinTech Benchmarks",
        icon="📊",
        parent_id=ml_root["id"],
        tags=["ml", "benchmarks"],
        blocks=[
            {"id": "b1", "type": "h2", "content": "Key Findings Across Benchmarks"},
            {
                "id": "b2",
                "type": "paragraph",
                "content": "On abrupt policy regime shifts (FinTech Credit Risk), ADWIN-triggered batch retraining recovered accuracy from 66.2% to 87-91%. On continuous gradual shifts like ELEC2 electricity prices, Hoeffding Adaptive Trees excel.",
            },
            {
                "id": "b3",
                "type": "callout",
                "content": "Data Quality Warning: ELEC2 Phase 1 contains constant imputed values in vicprice and vicdemand, which inflate univariate KS statistics if unflagged.",
            },
            {"id": "b4", "type": "paragraph", "content": "Parent note: [[Concept Drift & ML Systems]]. #evaluation"},
        ],
    )

    create_page(
        title="FastAPI Architecture Notes",
        icon="⚡",
        tags=["backend", "python", "architecture"],
        blocks=[
            {"id": "f1", "type": "h1", "content": "Clean FastAPI Patterns"},
            {
                "id": "f2",
                "type": "paragraph",
                "content": "Use lifespan context managers instead of deprecated on_event hooks. Offload CPU-heavy ML inference in WebSocket loops via asyncio.to_thread so pause/resume controls stay responsive.",
            },
            {
                "id": "f3",
                "type": "code",
                "language": "python",
                "content": "@asynccontextmanager\nasync def lifespan(app: FastAPI):\n    init_db()\n    yield",
            },
            {"id": "f4", "type": "paragraph", "content": "Pairs well with [[SQL Query Optimization]] and powers [[Concept Drift & ML Systems]]. #fastapi #python"},
        ],
    )

    create_page(
        title="SQL Query Optimization",
        icon="🗄️",
        tags=["database", "sql", "backend"],
        blocks=[
            {"id": "s1", "type": "h1", "content": "Practical Indexing & Query Tuning"},
            {"id": "s2", "type": "bullet", "content": "Avoid SELECT * on wide tables with large JSON/BLOB columns; project summary columns for list views."},
            {"id": "s3", "type": "bullet", "content": "Index foreign keys (parent_id, source_id, target_id) and timestamp columns used in ORDER BY."},
            {"id": "s4", "type": "bullet", "content": "For SQLite local-first apps, keep transactions short and use parameterized SQLAlchemy queries."},
            {"id": "s5", "type": "paragraph", "content": "Applied in [[FastAPI Architecture Notes]] and [[Welcome to Cortex]]. #sqlite #performance"},
        ],
    )

    create_page(
        title="Reading List & Papers",
        icon="📚",
        tags=["research", "papers"],
        blocks=[
            {"id": "r1", "type": "h1", "content": "Core Papers & Reading Notes"},
            {"id": "r2", "type": "todo", "checked": True, "content": "Gama et al. (2014) — A Survey on Concept Drift Adaptation"},
            {"id": "r3", "type": "todo", "checked": True, "content": "Bifet & Gavaldà (2007) — Learning from Time-Changing Data with Adaptive Windowing (ADWIN)"},
            {"id": "r4", "type": "todo", "checked": False, "content": "Lewis et al. (2020) — Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks"},
            {"id": "r5", "type": "paragraph", "content": "Notes feed directly into [[Concept Drift & ML Systems]] and [[RAG & Knowledge Graph Design]]. #rag"},
        ],
    )

    create_page(
        title="RAG & Knowledge Graph Design",
        icon="🕸️",
        parent_id=welcome["id"],
        tags=["rag", "ai", "graph"],
        blocks=[
            {"id": "g1", "type": "h2", "content": "Hybrid Retrieval Without Heavy Infrastructure"},
            {
                "id": "g2",
                "type": "paragraph",
                "content": "Combining word TF-IDF with character n-gram TF-IDF + SVD semantic projection gives fast bilingual (English & Vietnamese) retrieval locally with zero GPU or API key required.",
            },
            {
                "id": "g3",
                "type": "paragraph",
                "content": "When an optional Gemini or OpenAI API key is added in Settings, retrieved chunks become grounded context for natural synthesis. Linked to [[Reading List & Papers]] and [[Welcome to Cortex]]. #ai",
            },
        ],
    )
