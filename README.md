<div align="center">

# Cortex

### Notion-Style AI Second Brain App — Kanban Databases, Calendar, SM-2 Flashcards, Streaming RAG & Knowledge Graph

[![CI](https://github.com/Vu-Viet-Phong/cortex/actions/workflows/ci.yml/badge.svg)](https://github.com/Vu-Viet-Phong/cortex/actions/workflows/ci.yml)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable%20App-818CF8?style=for-the-badge)](./frontend/public/manifest.webmanifest)

*A local-first, security-hardened 3-column productivity workspace combining a drag-and-drop Notion block editor, Kanban/Table databases, Calendar deadlines, SM-2 Flashcards, Trash recovery, full Vault `.zip` backup, `[[WikiLink]]` Knowledge Graph, and streaming Hybrid RAG.*

</div>

---

## App Showcase

### 1. 3-Column App Workspace, Drag-and-Drop Blocks & Right Inspector
Write with `/` slash commands (Headings, Todos, Toggle Sections, Editable Tables, Callouts, Language-tagged Code with Copy, Image Upload/Paste, Dividers), `⋮⋮` drag-and-drop block reordering, inline text formatting, Light/Dark Liquid Glass themes, multi-tab open pages, and a **Right Inspector** for Incoming Backlinks, Outline, AI Related Notes, and an inline **AI Copilot**.

![Cortex 3-Column Block Editor](docs/screenshots/editor.png)

### 2. Interactive Kanban Board, Table View & Calendar Sync
Create Notion-style databases to track research, projects, and reading lists across **Kanban Board** (drag-and-drop across `To Do`, `In Progress`, `Done` + Card Detail Modal), **Table View**, and a monthly **Calendar & Deadlines** view synced with Daily Notes.

| Kanban Database | Calendar & Deadlines |
| :---: | :---: |
| ![Cortex Kanban Database](docs/screenshots/kanban-board.png) | ![Cortex Calendar View](docs/screenshots/calendar.png) |

### 3. SM-2 Spaced-Repetition Flashcard Study Mode
Generate Q&A flashcards straight from any note and practice active recall with **SM-2 interval scheduling**, ease-factor adaptation, and a **Due Today** review queue.

![Cortex Flashcard Study Mode](docs/screenshots/flashcards.png)

### 4. Interactive Knowledge Graph & Streaming Hybrid RAG
Explore explicit `[[WikiLinks]]` alongside **AI-discovered semantic links** in a force-directed ECharts graph, or stream answers across your Second Brain via a **cached TF-IDF + SVD index** (100% offline, with optional Gemini/OpenAI synthesis).

| Knowledge Graph | Ask Cortex AI (Streaming RAG) |
| :---: | :---: |
| ![Cortex Knowledge Graph](docs/screenshots/knowledge-graph.png) | ![Cortex Ask AI RAG](docs/screenshots/ask-rag.png) |

---

## Security Hardening

- **Encrypted Local Secrets:** Optional Gemini/OpenAI API keys are encrypted at rest with **Fernet** (`cryptography`) and sent strictly via HTTP headers (`x-goog-api-key` / `Bearer`), never URL query params.
- **Strict CORS & Optional Token Auth:** CORS defaults strictly to localhost (`CORTEX_CORS_ORIGINS`), with optional `CORTEX_API_TOKEN` enforcement and sliding-window AI rate limiting.
- **XSS & CSP Protection:** HTML-escaped ECharts tooltips, HTTPS/local-only image rendering with `referrerPolicy="no-referrer"`, and HTTP security headers (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`).
- **Safe File & Image Uploads:** Bounded 15 MB PDF/Markdown imports (magic-byte verified), UUID-named 8 MB image uploads (PNG/JPEG/GIF/WEBP), and soft-delete **Trash** + 1-click `.zip` Vault backups.

---

## Architecture

```mermaid
flowchart LR
    A["3-Column App Shell (Installable PWA)\nDark/Light Glass · Editor · Kanban · Calendar · SM-2 · Trash"] --> B["Hardened FastAPI Backend\nSQLite (Encrypted Keys · Soft Delete · Links · SM-2)"]
    C["Today's Daily Note · PDF/MD Importer · Local Image Upload"] --> B
    B --> D["Knowledge Graph Engine\n[[WikiLinks]] + TF-IDF Cosine Edges"]
    B --> E["Cached Streaming Hybrid RAG\nWord + Char-ngrams TF-IDF + SVD (SSE)"]
    E --> F{"Synthesis Mode"}
    F -->|Zero API Key| G["Local Grounded Extractive Answer"]
    F -->|Optional Key| H["Gemini / OpenAI API (Role-Separated)"]
```

---

## Quickstart

### Option 1 — Local Launcher (Windows PowerShell)
```powershell
pip install -r requirements.txt
cd frontend; npm install; cd ..
.\start.ps1          # Development mode (or .\start.ps1 -Prod for production build)
```

### Option 2 — Docker Compose
```bash
docker compose up --build
```

Open **http://127.0.0.1:3000** (or click **"Install Cortex"** in Chrome/Edge's address bar to run it as a standalone desktop window app via PWA!).

### Run Automated Tests & Security Checks
```powershell
python -m pytest backend/tests -v
cd frontend; npm audit --omit=dev; npm run typecheck; npm run build
```
