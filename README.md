<div align="center">

# Cortex

### Notion-Style AI Second Brain App — Kanban Databases, Hybrid RAG, Knowledge Graph & Flashcards

[![CI](https://github.com/Vu-Viet-Phong/cortex/actions/workflows/ci.yml/badge.svg)](https://github.com/Vu-Viet-Phong/cortex/actions/workflows/ci.yml)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable%20App-818CF8?style=for-the-badge)](./frontend/public/manifest.webmanifest)

*A local-first 3-column productivity workspace combining a drag-and-drop Notion block editor, Kanban & Table databases, Daily Notes, `[[WikiLink]]` Knowledge Graph, Spaced-Repetition Flashcards, and bilingual Hybrid RAG.*

</div>

---

## App Showcase

### 1. 3-Column App Workspace, Drag-and-Drop Blocks & Right Inspector
Write with `/` slash commands (Headings, Todos, Toggle Sections, Editable Tables, Callouts, Code, Image Embeds), `⋮⋮` drag-and-drop block reordering, multi-tab open pages, and a **Right Inspector** for Incoming Backlinks, Outline, AI Related Notes, and an inline **AI Copilot**.

![Cortex 3-Column Block Editor](docs/screenshots/editor.png)

### 2. Interactive Kanban Board & Table Database
Create Notion-style databases to track research, projects, and reading lists across **Kanban Board** (drag-and-drop across `To Do`, `In Progress`, `Done` + priorities) and **Table View**.

![Cortex Kanban Database](docs/screenshots/kanban-board.png)

### 3. Spaced-Repetition Flashcard Study Mode
Generate Q&A flashcards straight from any note and practice active recall with mastery tracking (`Again`, `Hard`, `Good`, `Easy`).

![Cortex Flashcard Study Mode](docs/screenshots/flashcards.png)

### 4. Interactive Knowledge Graph & Hybrid RAG
Explore explicit `[[WikiLinks]]` alongside **AI-discovered semantic links** in a force-directed ECharts graph, or query your entire Second Brain in English or Vietnamese (works 100% offline, with optional Gemini/OpenAI synthesis).

| Knowledge Graph | Ask Cortex AI (Hybrid RAG) |
| :---: | :---: |
| ![Cortex Knowledge Graph](docs/screenshots/knowledge-graph.png) | ![Cortex Ask AI RAG](docs/screenshots/ask-rag.png) |

---

## Architecture

```mermaid
flowchart LR
    A["3-Column App Shell (Installable PWA)\nMulti-Tabs · Block Editor · Kanban · Flashcards"] --> B["FastAPI REST Backend\nSQLite (Pages · Databases · Links · Flashcards)"]
    C["Today's Daily Note · PDF/MD Importer"] --> B
    B --> D["Knowledge Graph Engine\n[[WikiLinks]] + TF-IDF Cosine Edges"]
    B --> E["Hybrid RAG & AI Copilot\nWord + Char-ngrams TF-IDF + SVD"]
    E --> F{"Synthesis Mode"}
    F -->|Zero API Key| G["Local Grounded Extractive Answer"]
    F -->|Optional Key| H["Gemini / OpenAI API"]
```

---

## Quickstart

### One-Command Launcher (Windows PowerShell)
```powershell
pip install -r requirements.txt
cd frontend; npm install; cd ..
.\start.ps1
```

Open **http://127.0.0.1:3000** (or click **"Install Cortex"** in Chrome/Edge's address bar to run it as a standalone desktop window app via PWA!).

### Run Automated Tests
```powershell
python -m pytest backend/tests -v
cd frontend; npm run typecheck; npm run build
```
