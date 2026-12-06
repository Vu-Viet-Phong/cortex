<div align="center">

# Cortex

### Lightweight Notion-Style AI Second Brain, Hybrid RAG & Knowledge Graph

[![CI](https://github.com/Vu-Viet-Phong/cortex/actions/workflows/ci.yml/badge.svg)](https://github.com/Vu-Viet-Phong/cortex/actions/workflows/ci.yml)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![SQLite](https://img.shields.io/badge/SQLite-Local--First-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)

*A fast, local-first personal knowledge workspace combining a Notion-like block editor, `[[WikiLink]]` backlinks, interactive Knowledge Graph, and bilingual Hybrid RAG.*

</div>

---

## Showcase

### 1. Notion-Style Block Editor, `[[WikiLinks]]` & Inline AI Copilot
Write with `/` slash commands (Headings, To-do checkboxes, Callouts, Code blocks, Quotes, Dividers), `[[` page-link autocomplete, `#tags`, one-click AI actions (*Summarize*, *Tasks*, *Flashcards*, *Auto-Link*), and automatic **Backlinks + AI Semantic Related Notes**.

![Cortex Block Editor](docs/screenshots/editor.png)

### 2. Interactive Second Brain Knowledge Graph
Explore how your notes connect via explicit `[[WikiLinks]]` (solid blue) and **AI-discovered semantic links** (dashed amber) in a force-directed ECharts graph. Click any node to jump straight to that note.

![Cortex Knowledge Graph](docs/screenshots/knowledge-graph.png)

### 3. Ask Cortex — Hybrid RAG (Works 100% Offline + Optional Gemini / OpenAI)
Ask natural-language questions (English or Vietnamese) across your entire workspace with clickable source citations (`[1]`, `[2]`). Runs locally out-of-the-box with zero API keys, or upgrades to **Gemini / OpenAI** synthesis in Settings.

![Cortex Ask AI RAG](docs/screenshots/ask-rag.png)

---

## Architecture

```mermaid
flowchart LR
    A["Notion-Style Block Editor\n(/ Slash Menu · [[WikiLink]] · Ctrl+K)"] --> B["FastAPI REST Backend\nSQLite (Pages · Links · Settings)"]
    C["PDF / Markdown Importer\n(Auto AI Summary Callout)"] --> B
    B --> D["Knowledge Graph Engine\nExplicit [[Links]] + TF-IDF Cosine Edges"]
    B --> E["Hybrid RAG Engine\nWord + Char-ngrams TF-IDF + SVD"]
    E --> F{"Synthesis Mode"}
    F -->|Zero API Key| G["Local Grounded Extractive Answer"]
    F -->|Optional Key| H["Gemini / OpenAI API"]
```

---

## Key Features

- **Recursive Nested Pages:** Unlimited parent $\to$ child page hierarchy in the sidebar, pinning, icon picker, and Markdown `.md` export.
- **Tactile Block Editor:** `/` slash command menu, `[[` live WikiLink autocomplete, auto-save debounce, `#tag` extraction, and inline AI block actions.
- **Bilingual Hybrid RAG (`POST /api/rag/ask`):** Combines word TF-IDF, character n-gram (`char_wb`) TF-IDF, and `TruncatedSVD` semantic similarity for fast English & Vietnamese retrieval—100% free locally, with optional Gemini/OpenAI API key support in UI Settings.
- **Knowledge Graph (`GET /api/graph`):** Combines explicit `[[WikiLink]]` edges with adjustable cosine-similarity AI edges (`Similarity` slider).
- **PDF & Markdown Importer (`POST /api/import/file`):** Drag-and-drop `.pdf`, `.md`, or `.txt` files to parse into structured blocks with an automatic AI Summary callout.
- **`Ctrl+K` Command Palette:** Instant semantic + keyword search across all note titles, headings, and blocks.

---

## Quickstart

### One-Command Launcher (Windows PowerShell)
```powershell
pip install -r requirements.txt
cd frontend; npm install; cd ..
.\start.ps1
```

### Manual Development Servers
```powershell
# Terminal 1: FastAPI Backend (:8000)
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2: Next.js Frontend (:3000)
cd frontend
npm run dev
```

Open **http://127.0.0.1:3000** for Cortex, or **http://127.0.0.1:8000/docs** for API docs.

### Run Tests & Build Checks
```powershell
python -m pytest backend/tests -v
cd frontend; npm run typecheck; npm run build
```

---

## Project Structure

```text
cortex/
├── backend/
│   ├── app/
│   │   ├── engine/
│   │   │   ├── graph.py       # Knowledge Graph + semantic related pages
│   │   │   └── rag.py         # Hybrid RAG, Inline AI assist, PDF/MD parser
│   │   ├── db.py              # SQLite models (NotePage, NoteLink, AppSettings)
│   │   ├── main.py            # FastAPI endpoints
│   │   ├── schemas.py         # Pydantic request schemas
│   │   └── seed.py            # Interconnected starter Second Brain notes
│   └── tests/                 # Backend pytest suite
├── frontend/
│   └── src/
│       ├── app/               # Next.js workspace page & glass theme
│       ├── components/        # BlockEditor, SidebarTree, KnowledgeGraphView, AskCortexPanel, Modals
│       └── lib/               # API client & TypeScript types
├── docs/screenshots/          # App showcase screenshots
├── .github/workflows/ci.yml   # GitHub Actions CI
├── requirements.txt
└── start.ps1
```
