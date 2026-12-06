"""SQLite persistence for Cortex pages, WikiLink backlinks, and local AI settings."""
from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, create_engine, desc
from sqlalchemy.orm import declarative_base, sessionmaker

DB_PATH = Path(__file__).resolve().parents[1] / "cortex.db"
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

WIKILINK_RE = re.compile(r"\[\[([^\[\]]+?)\]\]")
TAG_RE = re.compile(r"(?:^|\s)#([a-zA-Z0-9_\-]{2,32})")


class NotePage(Base):
    """Recursive Notion-style page containing typed content blocks."""

    __tablename__ = "note_pages"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(256), nullable=False)
    icon = Column(String(32), nullable=False, default="📝")
    cover_gradient = Column(String(128), nullable=False, default="from-indigo-500/30 via-purple-500/20 to-rose-400/25")
    parent_id = Column(Integer, ForeignKey("note_pages.id", ondelete="SET NULL"), nullable=True)
    blocks_json = Column(Text, nullable=False, default="[]")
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
            "content_text": self.content_text,
        }


class NoteLink(Base):
    """Directed [[WikiLink]] edge between pages."""

    __tablename__ = "note_links"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(Integer, ForeignKey("note_pages.id", ondelete="CASCADE"), nullable=False, index=True)
    target_id = Column(Integer, ForeignKey("note_pages.id", ondelete="CASCADE"), nullable=False, index=True)


class AppSettings(Base):
    """Local workspace AI provider settings (never committed to git)."""

    __tablename__ = "app_settings"

    id = Column(Integer, primary_key=True)
    provider = Column(String(32), nullable=False, default="local")  # local | gemini | openai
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


def blocks_to_text(blocks: list[dict[str, Any]]) -> str:
    """Flatten structured blocks into plain/markdown text for search, links, and RAG."""
    lines: list[str] = []
    for b in blocks:
        btype = b.get("type", "paragraph")
        txt = str(b.get("content", "")).strip()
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
        elif btype == "divider":
            lines.append("---")
        else:
            lines.append(txt)
    return "\n".join(lines)


def extract_tags(text: str, explicit_tags: Optional[list[str]] = None) -> list[str]:
    found = {m.group(1).lower() for m in TAG_RE.finditer(text)}
    for t in explicit_tags or []:
        clean = t.strip().lstrip("#").lower()
        if clean:
            found.add(clean)
    return sorted(found)


def _rebuild_links(db: Any) -> None:
    """Recompute all [[WikiLink]] edges across existing pages."""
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


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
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
    parent_id: Optional[int] = None,
    tags: Optional[list[str]] = None,
    is_pinned: bool = False,
    cover_gradient: str = "from-indigo-500/30 via-purple-500/20 to-rose-400/25",
) -> dict[str, Any]:
    init_db()
    content_text = blocks_to_text(blocks)
    merged_tags = extract_tags(content_text, tags)
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        page = NotePage(
            title=title.strip() or "Untitled",
            icon=icon or "📝",
            cover_gradient=cover_gradient,
            parent_id=parent_id,
            blocks_json=json.dumps(blocks),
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
        if "parent_id" in updates:
            # Prevent self-parenting
            if updates["parent_id"] != page_id:
                page.parent_id = updates["parent_id"]
        if "is_pinned" in updates and updates["is_pinned"] is not None:
            page.is_pinned = bool(updates["is_pinned"])
        if "blocks" in updates and updates["blocks"] is not None:
            page.blocks_json = json.dumps(updates["blocks"])
            page.content_text = blocks_to_text(updates["blocks"])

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
        # Re-parent children to deleted page's parent so nothing gets orphaned
        db.query(NotePage).filter(NotePage.parent_id == page_id).update({"parent_id": page.parent_id})
        db.delete(page)
        db.commit()
        _rebuild_links(db)
        return True


def list_all_links() -> list[tuple[int, int]]:
    init_db()
    with SessionLocal() as db:
        return [(l.source_id, l.target_id) for l in db.query(NoteLink).all()]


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
