"""Starter knowledge base, Kanban/Table database, and flashcards seeded on first launch."""
from __future__ import annotations

from .db import (
    FlashcardDeckItem,
    NotePage,
    SessionLocal,
    create_flashcard,
    create_page,
    init_db,
)


def seed_initial_notes() -> None:
    """Populate interconnected Second Brain starter notes, Kanban tracker, and flashcards."""
    init_db()
    with SessionLocal() as db:
        has_notes = db.query(NotePage).count() > 0
        has_db_page = db.query(NotePage).filter(NotePage.page_type == "database").count() > 0
        has_cards = db.query(FlashcardDeckItem).count() > 0

    if not has_notes:
        welcome = create_page(
            title="Welcome to Cortex",
            icon="🧠",
            is_pinned=True,
            tags=["cortex", "guide"],
            blocks=[
                {"id": "w1", "type": "h1", "content": "Your AI Second Brain & Workspace"},
                {
                    "id": "w2",
                    "type": "callout",
                    "content": "Type '/' on any block for Slash Commands (Headings, Todos, Toggle, Table, Code). Type '[[' to link notes like [[Concept Drift & ML Systems]]. Open the Right Inspector to chat with AI while writing!",
                },
                {"id": "w3", "type": "h2", "content": "Core Workflows"},
                {"id": "w4", "type": "todo", "checked": True, "content": "Capture notes with nested sub-pages, Kanban boards & #tags"},
                {"id": "w5", "type": "todo", "checked": True, "content": "Explore connections in the Knowledge Graph"},
                {"id": "w6", "type": "todo", "checked": False, "content": "Review spaced-repetition flashcards in Study Mode"},
                {"id": "w7", "type": "paragraph", "content": "Related hubs: [[Concept Drift & ML Systems]], [[FastAPI Architecture Notes]], [[Project & Research Tracker]]. #second-brain"},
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
                    "type": "table",
                    "content": "",
                    "rows": [
                        ["Method", "Drift Type", "Signal"],
                        ["KS-Test / PSI", "Covariate p(X)", "Feature distribution shift"],
                        ["ADWIN / DDM", "Real Concept p(y|X)", "Prediction error spike"],
                        ["PCA MSE", "Multivariate", "Correlation breakdown"],
                    ],
                },
                {
                    "id": "m8",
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
                    "type": "toggle",
                    "content": "Data Quality Warning: ELEC2 Phase 1 Imputation Artifact",
                    "details": "Columns vicprice (0.003467) and vicdemand (0.422915) are constant across the first 11,472 rows, which inflates univariate KS statistics if not flagged.",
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

    if not has_db_page:
        create_page(
            title="Project & Research Tracker",
            icon="📋",
            page_type="database",
            is_pinned=True,
            tags=["kanban", "tasks", "roadmap"],
            cover_gradient="from-emerald-500/25 via-sky-500/20 to-purple-500/25",
            blocks=[
                {
                    "id": "db_intro",
                    "type": "paragraph",
                    "content": "Interactive Kanban & Table database tracking tasks across [[Concept Drift & ML Systems]] and [[RAG & Knowledge Graph Design]].",
                }
            ],
            database_items=[
                {
                    "id": "t1",
                    "title": "Benchmark ADWIN vs. Champion-Challenger on ELEC2",
                    "status": "Done",
                    "priority": "High",
                    "due_date": "2026-12-06",
                    "tag": "mlops",
                    "notes": "Achieved 38% RMSE reduction on electricity price forecast.",
                },
                {
                    "id": "t2",
                    "title": "Add RBF-MMD² embedding drift detector",
                    "status": "Done",
                    "priority": "Medium",
                    "due_date": "2026-12-06",
                    "tag": "nlp",
                    "notes": "Permutation p-value + 2D PCA scatter.",
                },
                {
                    "id": "t3",
                    "title": "Review Lewis et al. (2020) RAG Paper & summarize",
                    "status": "In Progress",
                    "priority": "High",
                    "due_date": "2026-12-08",
                    "tag": "research",
                    "notes": "Import PDF and generate flashcards.",
                },
                {
                    "id": "t4",
                    "title": "Deploy StreamGuard & Cortex demos to Render + Vercel",
                    "status": "To Do",
                    "priority": "Medium",
                    "due_date": "2026-12-10",
                    "tag": "devops",
                    "notes": "Attach public URLs to portfolio README.",
                },
                {
                    "id": "t5",
                    "title": "Write SQLite index benchmark notes",
                    "status": "To Do",
                    "priority": "Low",
                    "due_date": "2026-12-12",
                    "tag": "database",
                    "notes": "Verify foreign key query plans.",
                },
            ],
        )

    if not has_cards:
        create_flashcard(
            question="What is the difference between Covariate Drift and Real Concept Drift?",
            answer="Covariate drift shifts the input feature distribution p(X) while p(y|X) stays constant; Real concept drift alters the conditional decision boundary p(y|X), directly degrading model accuracy.",
            page_title="Concept Drift & ML Systems",
        )
        create_flashcard(
            question="Why did ELEC2 Phase 1 inflate univariate KS statistics for vicprice and vicdemand?",
            answer="The first 11,472 rows in ELEC2 contain constant imputed global-mean values (zero variance) for Victoria features before real telemetry was recorded.",
            page_title="ELEC2 & FinTech Benchmarks",
        )
        create_flashcard(
            question="How does Champion–Challenger shadow validation protect production models?",
            answer="When drift triggers retraining, the new Challenger is evaluated in shadow mode on incoming data against the active Champion and is only promoted if it strictly improves performance.",
            page_title="Concept Drift & ML Systems",
        )
        create_flashcard(
            question="Why does Cortex combine word TF-IDF with char_wb n-gram TF-IDF?",
            answer="Combining word n-grams with character n-grams (3–5) plus SVD enables fast bilingual (English & Vietnamese) semantic retrieval offline with zero GPU or API key.",
            page_title="RAG & Knowledge Graph Design",
        )
