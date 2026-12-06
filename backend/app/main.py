"""FastAPI backend for Cortex — AI Second Brain & Knowledge Graph."""
from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .db import (
    create_page,
    delete_page,
    get_page,
    get_settings,
    init_db,
    list_all_links,
    list_pages,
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
    version="1.0.0",
    description="Lightweight Notion-style AI Second Brain with Hybrid RAG & Knowledge Graph",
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
    return {"status": "ok", "service": "cortex"}


@app.get("/api/pages")
def api_list_pages() -> dict[str, Any]:
    pages = list_pages()
    return {"pages": pages}


@app.post("/api/pages")
def api_create_page(req: PageCreateRequest) -> dict[str, Any]:
    page = create_page(
        title=req.title,
        blocks=[b.model_dump() for b in req.blocks],
        icon=req.icon,
        parent_id=req.parent_id,
        tags=req.tags,
        is_pinned=req.is_pinned,
        cover_gradient=req.cover_gradient or "from-indigo-500/30 via-purple-500/20 to-rose-400/25",
    )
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
        return {"results": [{"page_id": p["id"], "page_title": p["title"], "icon": p["icon"], "section": "Page", "snippet": p["content_text"][:160], "score": 1.0} for p in pages[:8]]}
    hits = retrieve_relevant_chunks(query, pages, top_k=8)
    return {"results": hits}


@app.get("/api/graph")
def api_knowledge_graph(semantic_threshold: float = 0.22) -> dict[str, Any]:
    pages = list_pages()
    links = list_all_links()
    return build_knowledge_graph(pages, links, semantic_threshold=semantic_threshold)


@app.post("/api/rag/ask")
def api_rag_ask(req: RagAskRequest) -> dict[str, Any]:
    pages = list_pages()
    return ask_notes_rag(req.question, pages, top_k=req.top_k)


@app.post("/api/ai/assist")
def api_ai_assist(req: BlockAssistRequest) -> dict[str, Any]:
    pages = list_pages()
    return run_block_ai_assist(req.action, req.text, pages, current_page_id=req.page_id)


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
    # Add quick auto-summary callout at top of imported page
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
