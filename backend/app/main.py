"""FastAPI backend for Cortex — Hardened API, Vault Export, Image Uploads, Trash, SM-2 & Streaming RAG."""
from __future__ import annotations

import io
import json
import os
import re
import time
import uuid
import zipfile
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional

from fastapi import Body, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse

from .db import (
    UPLOADS_DIR,
    create_flashcard,
    create_page,
    delete_flashcard,
    delete_page,
    duplicate_page,
    get_or_create_daily_note,
    get_page,
    get_settings,
    init_db,
    list_all_links,
    list_flashcards,
    list_pages,
    list_trashed_pages,
    restore_page,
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
    stream_notes_rag,
)
from .schemas import (
    BlockAssistRequest,
    DailyNoteRequest,
    FlashcardCreateRequest,
    FlashcardReviewRequest,
    PageCreateRequest,
    PageUpdateRequest,
    RagAskRequest,
    SettingsUpdateRequest,
    TextImportRequest,
)
from .seed import seed_initial_notes

MAX_IMPORT_BYTES = 15 * 1024 * 1024  # 15 MB
MAX_IMAGE_BYTES = 8 * 1024 * 1024    # 8 MB
SAFE_UPLOAD_NAME_RE = re.compile(r"^[a-f0-9]{32}\.(png|jpg|jpeg|gif|webp)$")
AI_RATE_WINDOW: deque[float] = deque()
AI_RATE_LIMIT_PER_MIN = 45


def _check_ai_rate_limit() -> None:
    now = time.monotonic()
    while AI_RATE_WINDOW and now - AI_RATE_WINDOW[0] > 60.0:
        AI_RATE_WINDOW.popleft()
    if len(AI_RATE_WINDOW) >= AI_RATE_LIMIT_PER_MIN:
        raise HTTPException(status_code=429, detail="Too many AI requests. Please wait a few seconds.")
    AI_RATE_WINDOW.append(now)


async def _read_bounded_upload(file: UploadFile, limit_bytes: int) -> bytes:
    buf = bytearray()
    chunk_size = 1024 * 1024
    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        buf.extend(chunk)
        if len(buf) > limit_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds maximum allowed size ({limit_bytes // (1024 * 1024)} MB).",
            )
    return bytes(buf)


def _detect_image_ext(raw: bytes) -> Optional[str]:
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if raw.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if raw.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "webp"
    return None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    seed_initial_notes()
    yield


app = FastAPI(
    title="Cortex API",
    version="2.1.0",
    description="Hardened Notion-style AI Second Brain with Kanban Databases, Calendar, Trash, SM-2 Flashcards & Streaming RAG",
    lifespan=lifespan,
)

_raw_origins = os.getenv("CORTEX_CORS_ORIGINS", "http://127.0.0.1:3000,http://localhost:3000")
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Cortex-Token"],
)


@app.middleware("http")
async def security_and_optional_auth_middleware(request: Request, call_next):
    required_token = os.getenv("CORTEX_API_TOKEN", "").strip()
    path = request.url.path
    if required_token and path.startswith("/api/") and request.method != "OPTIONS":
        if path not in ("/api/health",) and not path.startswith("/api/uploads/"):
            auth_header = request.headers.get("Authorization", "")
            token_header = request.headers.get("X-Cortex-Token", "")
            bearer = auth_header[7:].strip() if auth_header.startswith("Bearer ") else ""
            if token_header != required_token and bearer != required_token:
                return JSONResponse(status_code=401, content={"detail": "Unauthorized API token"})

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "cortex", "version": "2.1.0"}


@app.get("/api/pages")
def api_list_pages() -> dict[str, Any]:
    return {"pages": list_pages()}


@app.get("/api/trash")
def api_list_trash() -> dict[str, Any]:
    return {"pages": list_trashed_pages()}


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
def api_daily_note(req: Optional[DailyNoteRequest] = Body(default=None)) -> dict[str, Any]:
    page = get_or_create_daily_note(target_date=req.date if req else None)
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


@app.post("/api/pages/{page_id}/duplicate")
def api_duplicate_page(page_id: int) -> dict[str, Any]:
    page = duplicate_page(page_id)
    if not page:
        raise HTTPException(status_code=404, detail=f"Page #{page_id} not found")
    all_pages = list_pages()
    page["related_pages"] = compute_related_pages(all_pages, page["id"], top_k=4)
    return {"page": page}


@app.post("/api/pages/{page_id}/restore")
def api_restore_page(page_id: int) -> dict[str, Any]:
    page = restore_page(page_id)
    if not page:
        raise HTTPException(status_code=404, detail=f"Trashed page #{page_id} not found")
    return {"page": page}


@app.delete("/api/pages/{page_id}")
def api_delete_page(page_id: int, permanent: bool = False) -> dict[str, bool]:
    if not delete_page(page_id, permanent=permanent):
        raise HTTPException(status_code=404, detail=f"Page #{page_id} not found")
    return {"deleted": True, "permanent": permanent}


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
    _check_ai_rate_limit()
    return ask_notes_rag(req.question, list_pages(), top_k=req.top_k)


@app.post("/api/rag/ask/stream")
def api_rag_ask_stream(req: RagAskRequest) -> StreamingResponse:
    _check_ai_rate_limit()
    pages = list_pages()
    return StreamingResponse(
        stream_notes_rag(req.question, pages, top_k=req.top_k),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.post("/api/ai/assist")
def api_ai_assist(req: BlockAssistRequest) -> dict[str, Any]:
    _check_ai_rate_limit()
    return run_block_ai_assist(req.action, req.text, list_pages(), current_page_id=req.page_id)


@app.get("/api/flashcards")
def api_list_flashcards() -> dict[str, Any]:
    return {"cards": list_flashcards()}


@app.post("/api/flashcards")
def api_create_flashcard(req: FlashcardCreateRequest) -> dict[str, Any]:
    return {"card": create_flashcard(req.question, req.answer, req.page_id, req.page_title)}


@app.post("/api/flashcards/generate/{page_id}")
def api_generate_flashcards_from_page(page_id: int) -> dict[str, Any]:
    _check_ai_rate_limit()
    page = get_page(page_id)
    if not page:
        raise HTTPException(status_code=404, detail=f"Page #{page_id} not found")
    ai_res = run_block_ai_assist("flashcards", page["content_text"][:6000], list_pages(), current_page_id=page_id)
    raw = ai_res["result"]
    created = []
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
    raw = await _read_bounded_upload(file, MAX_IMPORT_BYTES)
    safe_name = Path(file.filename or "Imported_Note").name
    lower = safe_name.lower()
    if not lower.endswith((".pdf", ".md", ".txt")):
        raise HTTPException(status_code=400, detail="Only .pdf, .md, and .txt files are supported.")

    if lower.endswith(".pdf"):
        if not raw.startswith(b"%PDF-"):
            raise HTTPException(status_code=400, detail="Invalid PDF file header.")
        try:
            text = extract_pdf_text(raw)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Failed to read PDF: {exc}") from exc
        icon = "📄"
        title = safe_name[:-4]
    else:
        text = raw.decode("utf-8", errors="replace")
        icon = "📥"
        title = safe_name.rsplit(".", 1)[0]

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
        title=title[:200],
        blocks=[summary_block, *blocks[:120]],
        icon=icon,
        parent_id=parent_id,
        tags=["imported"],
    )
    return {"page": page}


@app.post("/api/uploads/image")
async def api_upload_image(file: UploadFile = File(...)) -> dict[str, str]:
    init_db()
    raw = await _read_bounded_upload(file, MAX_IMAGE_BYTES)
    ext = _detect_image_ext(raw)
    if not ext:
        raise HTTPException(status_code=400, detail="Unsupported or invalid image. Allowed: PNG, JPEG, GIF, WEBP.")
    safe_filename = f"{uuid.uuid4().hex}.{ext}"
    target = UPLOADS_DIR / safe_filename
    target.write_bytes(raw)
    return {"filename": safe_filename, "url": f"/api/uploads/{safe_filename}"}


@app.get("/api/uploads/{filename}")
def api_get_uploaded_image(filename: str) -> FileResponse:
    init_db()
    if not SAFE_UPLOAD_NAME_RE.match(filename):
        raise HTTPException(status_code=400, detail="Invalid file identifier.")
    target = (UPLOADS_DIR / filename).resolve()
    if target.parent != UPLOADS_DIR.resolve() or not target.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(path=str(target), headers={"X-Content-Type-Options": "nosniff"})


@app.get("/api/export/vault")
def api_export_vault() -> Response:
    init_db()
    pages = list_pages()
    cards = list_flashcards()
    buf = io.BytesIO()
    used_names: set[str] = set()

    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in pages:
            slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", p["title"]).strip("_") or f"page_{p['id']}"
            candidate = slug
            idx = 1
            while candidate.lower() in used_names:
                idx += 1
                candidate = f"{slug}_{idx}"
            used_names.add(candidate.lower())

            if p.get("page_type") == "database":
                zf.writestr(f"databases/{candidate}.json", json.dumps(p, indent=2, ensure_ascii=False))
            md = f"# {p['icon']} {p['title']}\n\nTags: {', '.join(p.get('tags', []))}\n\n{p.get('content_text', '')}\n"
            zf.writestr(f"notes/{candidate}.md", md)

        zf.writestr("flashcards.json", json.dumps(cards, indent=2, ensure_ascii=False))
        zf.writestr("vault_backup.json", json.dumps({"pages": pages, "flashcards": cards}, indent=2, ensure_ascii=False))

        if UPLOADS_DIR.exists():
            for img_path in UPLOADS_DIR.iterdir():
                if img_path.is_file() and SAFE_UPLOAD_NAME_RE.match(img_path.name):
                    zf.write(img_path, arcname=f"uploads/{img_path.name}")

    return Response(
        content=buf.getvalue(),
        media_type="application/zip",
        headers={
            "Content-Disposition": 'attachment; filename="cortex-vault-backup.zip"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.get("/api/settings")
def api_get_settings() -> dict[str, Any]:
    return get_settings()


@app.put("/api/settings")
def api_update_settings(req: SettingsUpdateRequest) -> dict[str, Any]:
    return update_settings(req.provider, req.model_name, req.api_key)
