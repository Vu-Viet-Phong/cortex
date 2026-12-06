"""FastAPI backend for Cortex — AI Second Brain, Databases, Knowledge Graph, RAG & Flashcards."""
from __future__ import annotations

import re
from contextlib import asynccontextmanager
from typing import Any, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .db import (
    create_flashcard,
    create_page,
    delete_flashcard,
    delete_page,
    get_or_create_daily_note,
    get_page,
    get_settings,
    init_db,
    list_all_links,
    list_flashcards,
    list_pages,
    update_flashcard_mastery,
    update_page,
    update_settings,
)
from .engine.graph import build_knowledge_graph, compute_related_pages
from .engine.rag import (
    ask_notes_rag,
    extract_pdf_text,
    parse_markdown_to_blocks,
    retrieve_relevant_chunks,
    run_block_ai_assist,
)
from .schemas import (
    BlockAssistRequest,
    FlashcardCreateRequest,
    FlashcardReviewRequest,
    PageCreateRequest,
    PageUpdateRequest,
    RagAskRequest,
    SettingsUpdateRequest,
    TextImportRequest,
)
from .seed import seed_initial_notes


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    seed_initial_notes()
    yield


app = FastAPI(
    title="Cortex API",
    version="2.0.0",
    description="Notion-style AI Second Brain with Kanban Databases, Hybrid RAG, Knowledge Graph & Flashcards",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "cortex", "version": "2.0.0"}


@app.get("/api/pages")
def api_list_pages() -> dict[str, Any]:
    return {"pages": list_pages()}


@app.post("/api/pages")
def api_create_page(req: PageCreateRequest) -> dict[str, Any]:
    page = create_page(
        title=req.title,
        blocks=[b.model_dump() for b in req.blocks],
        icon=req.icon,
        page_type=req.page_type,
        database_items=[d.model_dump() for d in req.database_items],
        parent_id=req.parent_id,
        tags=req.tags,
        is_pinned=req.is_pinned,
        cover_gradient=req.cover_gradient or "from-indigo-500/30 via-purple-500/20 to-rose-400/25",
    )
    return {"page": page}


@app.post("/api/pages/daily")
def api_daily_note() -> dict[str, Any]:
    page = get_or_create_daily_note()
    all_pages = list_pages()
    page["related_pages"] = compute_related_pages(all_pages, page["id"], top_k=4)
    return {"page": page}


@app.get("/api/pages/{page_id}")
def api_get_page(page_id: int) -> dict[str, Any]:
    page = get_page(page_id)
    if not page:
        raise HTTPException(status_code=404, detail=f"Page #{page_id} not found")
    all_pages = list_pages()
    page["related_pages"] = compute_related_pages(all_pages, page_id, top_k=4)
    return {"page": page}


@app.patch("/api/pages/{page_id}")
def api_update_page(page_id: int, req: PageUpdateRequest) -> dict[str, Any]:
    updates = req.model_dump(exclude_unset=True)
    if "blocks" in updates and updates["blocks"] is not None:
        updates["blocks"] = [b.model_dump() for b in req.blocks or []]
    if "database_items" in updates and updates["database_items"] is not None:
        updates["database_items"] = [d.model_dump() for d in req.database_items or []]
    page = update_page(page_id, updates)
    if not page:
        raise HTTPException(status_code=404, detail=f"Page #{page_id} not found")
    all_pages = list_pages()
    page["related_pages"] = compute_related_pages(all_pages, page_id, top_k=4)
    return {"page": page}


@app.delete("/api/pages/{page_id}")
def api_delete_page(page_id: int) -> dict[str, bool]:
    if not delete_page(page_id):
        raise HTTPException(status_code=404, detail=f"Page #{page_id} not found")
    return {"deleted": True}


@app.get("/api/search")
def api_search(q: str = "") -> dict[str, Any]:
    pages = list_pages()
    query = q.strip()
    if not query:
        return {
            "results": [
                {
                    "page_id": p["id"],
                    "page_title": p["title"],
                    "icon": p["icon"],
                    "section": p.get("page_type", "note").upper(),
                    "snippet": p["content_text"][:160],
                    "score": 1.0,
                }
                for p in pages[:10]
            ]
        }
    return {"results": retrieve_relevant_chunks(query, pages, top_k=8)}


@app.get("/api/graph")
def api_knowledge_graph(semantic_threshold: float = 0.22) -> dict[str, Any]:
    return build_knowledge_graph(list_pages(), list_all_links(), semantic_threshold=semantic_threshold)


@app.post("/api/rag/ask")
def api_rag_ask(req: RagAskRequest) -> dict[str, Any]:
    return ask_notes_rag(req.question, list_pages(), top_k=req.top_k)


@app.post("/api/ai/assist")
def api_ai_assist(req: BlockAssistRequest) -> dict[str, Any]:
    return run_block_ai_assist(req.action, req.text, list_pages(), current_page_id=req.page_id)


@app.get("/api/flashcards")
def api_list_flashcards() -> dict[str, Any]:
    return {"cards": list_flashcards()}


@app.post("/api/flashcards")
def api_create_flashcard(req: FlashcardCreateRequest) -> dict[str, Any]:
    return {"card": create_flashcard(req.question, req.answer, req.page_id, req.page_title)}


@app.post("/api/flashcards/generate/{page_id}")
def api_generate_flashcards_from_page(page_id: int) -> dict[str, Any]:
    page = get_page(page_id)
    if not page:
        raise HTTPException(status_code=404, detail=f"Page #{page_id} not found")
    ai_res = run_block_ai_assist("flashcards", page["content_text"][:6000], list_pages(), current_page_id=page_id)
    raw = ai_res["result"]
    created = []
    # Parse Q/A lines (handles both "Q1: ...\nA1: ..." and "Q: ... | A: ...")
    pairs = re.findall(r"Q\d*:\s*(.+?)(?:\s*\|\s*|\n+)A\d*:\s*(.+?)(?=\n+Q\d*:|$)", raw, flags=re.DOTALL)
    for q, a in pairs:
        if q.strip() and a.strip():
            created.append(create_flashcard(q.strip(), a.strip(), page_id=page_id, page_title=page["title"]))
    return {"created": created, "mode": ai_res["mode"]}


@app.post("/api/flashcards/{card_id}/review")
def api_review_flashcard(card_id: int, req: FlashcardReviewRequest) -> dict[str, Any]:
    card = update_flashcard_mastery(card_id, req.rating)
    if not card:
        raise HTTPException(status_code=404, detail=f"Flashcard #{card_id} not found")
    return {"card": card}


@app.delete("/api/flashcards/{card_id}")
def api_delete_flashcard(card_id: int) -> dict[str, bool]:
    if not delete_flashcard(card_id):
        raise HTTPException(status_code=404, detail=f"Flashcard #{card_id} not found")
    return {"deleted": True}


@app.post("/api/import/text")
def api_import_text(req: TextImportRequest) -> dict[str, Any]:
    blocks = parse_markdown_to_blocks(req.raw_text)
    page = create_page(title=req.title, blocks=blocks, icon=req.icon, parent_id=req.parent_id, tags=["imported"])
    return {"page": page}


@app.post("/api/import/file")
async def api_import_file(
    file: UploadFile = File(...),
    parent_id: Optional[int] = Form(None),
) -> dict[str, Any]:
    raw = await file.read()
    filename = file.filename or "Imported Note"
    lower = filename.lower()
    if lower.endswith(".pdf"):
        try:
            text = extract_pdf_text(raw)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Failed to read PDF: {exc}") from exc
        icon = "📄"
        title = filename[:-4]
    else:
        text = raw.decode("utf-8", errors="replace")
        icon = "📥"
        title = filename.rsplit(".", 1)[0]

    if not text.strip():
        raise HTTPException(status_code=400, detail="Uploaded file contained no extractable text.")

    blocks = parse_markdown_to_blocks(text)
    summary = run_block_ai_assist("summarize", text[:6000], list_pages())
    summary_block = {
        "id": "imp_summary",
        "type": "callout",
        "content": f"AI Summary ({summary['mode']}):\n{summary['result']}",
    }
    page = create_page(
        title=title,
        blocks=[summary_block, *blocks[:120]],
        icon=icon,
        parent_id=parent_id,
        tags=["imported"],
    )
    return {"page": page}


@app.get("/api/settings")
def api_get_settings() -> dict[str, Any]:
    return get_settings()


@app.put("/api/settings")
def api_update_settings(req: SettingsUpdateRequest) -> dict[str, Any]:
    return update_settings(req.provider, req.model_name, req.api_key)
