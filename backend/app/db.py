"""SQLite persistence for Cortex pages, Kanban/Table databases, WikiLinks, and settings."""
from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, create_engine, desc, text
from sqlalchemy.orm import declarative_base, sessionmaker

DB_PATH = Path(__file__).resolve().parents[1] / "cortex.db"
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

WIKILINK_RE = re.compile(r"\[\[([^\[\]]+?)\]\]")
TAG_RE = re.compile(r"(?:^|\s)#([a-zA-Z0-9_\-]{2,32})")
FLASHCARD_RE = re.compile(r"Q\d*:\s*(.+?)\s*\n+A\d*:\s*(.+?)(?=\n+Q\d*:|$)", re.DOTALL)


class NotePage(Base):
    """Recursive Notion-style page or Kanban/Table database."""

    __tablename__ = "note_pages"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(256), nullable=False)
    icon = Column(String(32), nullable=False, default="📝")
    cover_gradient = Column(String(128), nullable=False, default="from-indigo-500/30 via-purple-500/20 to-rose-400/25")
    page_type = Column(String(32), nullable=False, default="note")  # note | database | daily
    parent_id = Column(Integer, ForeignKey("note_pages.id", ondelete="SET NULL"), nullable=True)
    blocks_json = Column(Text, nullable=False, default="[]")
    database_json = Column(Text, nullable=False, default="[]")
    content_text = Column(Text, nullable=False, default="")
    tags_json = Column(Text, nullable=False, default="[]")
    is_pinned = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_summary(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "title": self.title,
            "icon": self.icon,
            "cover_gradient": self.cover_gradient,
            "page_type": self.page_type or "note",
            "parent_id": self.parent_id,
            "tags": json.loads(self.tags_json),
            "is_pinned": self.is_pinned,
            "word_count": len(self.content_text.split()),
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }

    def to_detail(self) -> dict[str, Any]:
        return {
            **self.to_summary(),
            "blocks": json.loads(self.blocks_json),
            "database_items": json.loads(self.database_json or "[]"),
            "content_text": self.content_text,
        }


class NoteLink(Base):
    """Directed [[WikiLink]] edge between pages."""

    __tablename__ = "note_links"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(Integer, ForeignKey("note_pages.id", ondelete="CASCADE"), nullable=False, index=True)
    target_id = Column(Integer, ForeignKey("note_pages.id", ondelete="CASCADE"), nullable=False, index=True)


class FlashcardDeckItem(Base):
    """Spaced-repetition study card stored locally."""

    __tablename__ = "flashcards"

    id = Column(Integer, primary_key=True, index=True)
    page_id = Column(Integer, ForeignKey("note_pages.id", ondelete="CASCADE"), nullable=True, index=True)
    page_title = Column(String(256), nullable=False, default="Workspace")
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    mastery = Column(Integer, nullable=False, default=0)  # 0..5
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "page_id": self.page_id,
            "page_title": self.page_title,
            "question": self.question,
            "answer": self.answer,
            "mastery": self.mastery,
            "created_at": self.created_at.isoformat(),
        }


class AppSettings(Base):
    """Local workspace AI provider settings."""

    __tablename__ = "app_settings"

    id = Column(Integer, primary_key=True)
    provider = Column(String(32), nullable=False, default="local")
    model_name = Column(String(128), nullable=False, default="gemini-2.5-flash")
    api_key = Column(String(512), nullable=False, default="")

    def to_public_dict(self) -> dict[str, Any]:
        key = self.api_key or ""
        masked = f"{key[:4]}••••{key[-4:]}" if len(key) > 8 else ("••••" if key else "")
        return {
            "provider": self.provider,
            "model_name": self.model_name,
            "has_api_key": bool(key),
            "api_key_masked": masked,
        }


def blocks_to_text(blocks: list[dict[str, Any]], database_items: Optional[list[dict[str, Any]]] = None) -> str:
    """Flatten structured blocks and optional database rows into plain text for search & RAG."""
    lines: list[str] = []
    for b in blocks:
        btype = b.get("type", "paragraph")
        txt = str(b.get("content", "")).strip()
        if btype == "table":
            rows = b.get("rows") or []
            for r in rows:
                lines.append(" | ".join(str(cell) for cell in r))
            continue
        if btype == "toggle":
            body = str(b.get("details", "")).strip()
            if txt or body:
                lines.append(f"{txt}\n{body}".strip())
            continue
        if not txt and btype != "divider":
            continue
        if btype == "h1":
            lines.append(f"# {txt}")
        elif btype == "h2":
            lines.append(f"## {txt}")
        elif btype == "h3":
            lines.append(f"### {txt}")
        elif btype == "todo":
            mark = "x" if b.get("checked") else " "
            lines.append(f"- [{mark}] {txt}")
        elif btype == "bullet":
            lines.append(f"- {txt}")
        elif btype == "quote":
            lines.append(f"> {txt}")
        elif btype == "callout":
            lines.append(f"[Note] {txt}")
        elif btype == "code":
            lines.append(f"```\n{txt}\n```")
        elif btype == "image":
            lines.append(f"[Image: {b.get('caption') or txt}]")
        elif btype == "divider":
            lines.append("---")
        else:
            lines.append(txt)

    for item in database_items or []:
        lines.append(
            f"[{item.get('status', 'To Do')}] {item.get('title', '')} "
            f"(Priority: {item.get('priority', 'Medium')}) {item.get('notes', '')}"
        )
    return "\n".join(lines)


def extract_tags(text: str, explicit_tags: Optional[list[str]] = None) -> list[str]:
    found = {m.group(1).lower() for m in TAG_RE.finditer(text)}
    for t in explicit_tags or []:
        clean = t.strip().lstrip("#").lower()
        if clean:
            found.add(clean)
    return sorted(found)


def _rebuild_links(db: Any) -> None:
    pages = db.query(NotePage).all()
    title_to_id = {p.title.strip().lower(): p.id for p in pages}

    db.query(NoteLink).delete()
    seen: set[tuple[int, int]] = set()
    for p in pages:
        for match in WIKILINK_RE.finditer(f"{p.title}\n{p.content_text}"):
            target_title = match.group(1).strip().lower()
            target_id = title_to_id.get(target_title)
            if target_id and target_id != p.id and (p.id, target_id) not in seen:
                seen.add((p.id, target_id))
                db.add(NoteLink(source_id=p.id, target_id=target_id))
    db.commit()


def _ensure_migrations() -> None:
    with engine.begin() as conn:
        cols = {row[1] for row in conn.execute(text("PRAGMA table_info(note_pages)")).fetchall()}
        if "page_type" not in cols:
            conn.execute(text("ALTER TABLE note_pages ADD COLUMN page_type VARCHAR(32) NOT NULL DEFAULT 'note'"))
        if "database_json" not in cols:
            conn.execute(text("ALTER TABLE note_pages ADD COLUMN database_json TEXT NOT NULL DEFAULT '[]'"))


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    _ensure_migrations()
    with SessionLocal() as db:
        if not db.query(AppSettings).filter(AppSettings.id == 1).first():
            db.add(AppSettings(id=1, provider="local", model_name="gemini-2.5-flash", api_key=""))
            db.commit()


def list_pages() -> list[dict[str, Any]]:
    init_db()
    with SessionLocal() as db:
        rows = db.query(NotePage).order_by(desc(NotePage.is_pinned), desc(NotePage.updated_at)).all()
        return [r.to_detail() for r in rows]


def get_page(page_id: int) -> Optional[dict[str, Any]]:
    init_db()
    with SessionLocal() as db:
        p = db.query(NotePage).filter(NotePage.id == page_id).first()
        if not p:
            return None
        incoming = (
            db.query(NotePage)
            .join(NoteLink, NoteLink.source_id == NotePage.id)
            .filter(NoteLink.target_id == page_id)
            .all()
        )
        outgoing = (
            db.query(NotePage)
            .join(NoteLink, NoteLink.target_id == NotePage.id)
            .filter(NoteLink.source_id == page_id)
            .all()
        )
        detail = p.to_detail()
        detail["backlinks"] = [x.to_summary() for x in incoming]
        detail["outgoing_links"] = [x.to_summary() for x in outgoing]
        return detail


def create_page(
    title: str,
    blocks: list[dict[str, Any]],
    icon: str = "📝",
    page_type: str = "note",
    database_items: Optional[list[dict[str, Any]]] = None,
    parent_id: Optional[int] = None,
    tags: Optional[list[str]] = None,
    is_pinned: bool = False,
    cover_gradient: str = "from-indigo-500/30 via-purple-500/20 to-rose-400/25",
) -> dict[str, Any]:
    init_db()
    db_items = database_items or []
    content_text = blocks_to_text(blocks, db_items)
    merged_tags = extract_tags(content_text, tags)
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        page = NotePage(
            title=title.strip() or "Untitled",
            icon=icon or "📝",
            cover_gradient=cover_gradient,
            page_type=page_type or "note",
            parent_id=parent_id,
            blocks_json=json.dumps(blocks),
            database_json=json.dumps(db_items),
            content_text=content_text,
            tags_json=json.dumps(merged_tags),
            is_pinned=is_pinned,
            created_at=now,
            updated_at=now,
        )
        db.add(page)
        db.commit()
        db.refresh(page)
        _rebuild_links(db)
        pid = page.id
    res = get_page(pid)
    assert res is not None
    return res


def get_or_create_daily_note() -> dict[str, Any]:
    init_db()
    today_str = datetime.now().strftime("%Y-%m-%d")
    daily_title = f"Daily Note — {today_str}"
    with SessionLocal() as db:
        existing = db.query(NotePage).filter(NotePage.title == daily_title).first()
        if existing:
            pid = existing.id
        else:
            pid = None
    if pid is not None:
        res = get_page(pid)
        assert res is not None
        return res

    return create_page(
        title=daily_title,
        icon="📅",
        page_type="daily",
        tags=["daily", "journal"],
        cover_gradient="from-sky-500/30 via-indigo-500/25 to-emerald-400/20",
        blocks=[
            {"id": "d1", "type": "h1", "content": f"Daily Log ({today_str})"},
            {"id": "d2", "type": "h2", "content": "Top 3 Priorities"},
            {"id": "d3", "type": "todo", "checked": False, "content": "Review key notes & [[Welcome to Cortex]]"},
            {"id": "d4", "type": "todo", "checked": False, "content": "Deep work block"},
            {"id": "d5", "type": "h2", "content": "Scratchpad & Reflections"},
            {"id": "d6", "type": "paragraph", "content": ""},
        ],
    )


def update_page(page_id: int, updates: dict[str, Any]) -> Optional[dict[str, Any]]:
    init_db()
    with SessionLocal() as db:
        page = db.query(NotePage).filter(NotePage.id == page_id).first()
        if not page:
            return None
        if "title" in updates and updates["title"] is not None:
            page.title = updates["title"].strip() or "Untitled"
        if "icon" in updates and updates["icon"] is not None:
            page.icon = updates["icon"]
        if "cover_gradient" in updates and updates["cover_gradient"] is not None:
            page.cover_gradient = updates["cover_gradient"]
        if "page_type" in updates and updates["page_type"] is not None:
            page.page_type = updates["page_type"]
        if "parent_id" in updates and updates["parent_id"] != page_id:
            page.parent_id = updates["parent_id"]
        if "is_pinned" in updates and updates["is_pinned"] is not None:
            page.is_pinned = bool(updates["is_pinned"])

        blocks = json.loads(page.blocks_json)
        db_items = json.loads(page.database_json or "[]")
        if "blocks" in updates and updates["blocks"] is not None:
            blocks = updates["blocks"]
            page.blocks_json = json.dumps(blocks)
        if "database_items" in updates and updates["database_items"] is not None:
            db_items = updates["database_items"]
            page.database_json = json.dumps(db_items)

        page.content_text = blocks_to_text(blocks, db_items)
        explicit = updates["tags"] if "tags" in updates and updates["tags"] is not None else json.loads(page.tags_json)
        page.tags_json = json.dumps(extract_tags(page.content_text, explicit))
        page.updated_at = datetime.now(timezone.utc)
        db.commit()
        _rebuild_links(db)
    return get_page(page_id)


def delete_page(page_id: int) -> bool:
    init_db()
    with SessionLocal() as db:
        page = db.query(NotePage).filter(NotePage.id == page_id).first()
        if not page:
            return False
        db.query(NotePage).filter(NotePage.parent_id == page_id).update({"parent_id": page.parent_id})
        db.delete(page)
        db.commit()
        _rebuild_links(db)
        return True


def list_all_links() -> list[tuple[int, int]]:
    init_db()
    with SessionLocal() as db:
        return [(l.source_id, l.target_id) for l in db.query(NoteLink).all()]


def list_flashcards() -> list[dict[str, Any]]:
    init_db()
    with SessionLocal() as db:
        rows = db.query(FlashcardDeckItem).order_by(FlashcardDeckItem.mastery, desc(FlashcardDeckItem.id)).all()
        return [r.to_dict() for r in rows]


def create_flashcard(question: str, answer: str, page_id: Optional[int] = None, page_title: str = "Workspace") -> dict[str, Any]:
    init_db()
    with SessionLocal() as db:
        card = FlashcardDeckItem(
            page_id=page_id,
            page_title=page_title,
            question=question.strip(),
            answer=answer.strip(),
            mastery=0,
        )
        db.add(card)
        db.commit()
        db.refresh(card)
        return card.to_dict()


def update_flashcard_mastery(card_id: int, rating: str) -> Optional[dict[str, Any]]:
    init_db()
    with SessionLocal() as db:
        card = db.query(FlashcardDeckItem).filter(FlashcardDeckItem.id == card_id).first()
        if not card:
            return None
        if rating == "again":
            card.mastery = 0
        elif rating == "hard":
            card.mastery = max(1, card.mastery)
        elif rating == "good":
            card.mastery = min(5, card.mastery + 1)
        elif rating == "easy":
            card.mastery = min(5, card.mastery + 2)
        db.commit()
        db.refresh(card)
        return card.to_dict()


def delete_flashcard(card_id: int) -> bool:
    init_db()
    with SessionLocal() as db:
        card = db.query(FlashcardDeckItem).filter(FlashcardDeckItem.id == card_id).first()
        if not card:
            return False
        db.delete(card)
        db.commit()
        return True


def get_settings() -> dict[str, Any]:
    init_db()
    with SessionLocal() as db:
        s = db.query(AppSettings).filter(AppSettings.id == 1).first()
        assert s is not None
        return s.to_public_dict()


def get_raw_settings() -> tuple[str, str, str]:
    init_db()
    with SessionLocal() as db:
        s = db.query(AppSettings).filter(AppSettings.id == 1).first()
        assert s is not None
        return s.provider, s.model_name, s.api_key


def update_settings(provider: str, model_name: str, api_key: Optional[str] = None) -> dict[str, Any]:
    init_db()
    with SessionLocal() as db:
        s = db.query(AppSettings).filter(AppSettings.id == 1).first()
        assert s is not None
        s.provider = provider
        s.model_name = model_name
        if api_key is not None:
            s.api_key = api_key.strip()
        db.commit()
        db.refresh(s)
        return s.to_public_dict()
