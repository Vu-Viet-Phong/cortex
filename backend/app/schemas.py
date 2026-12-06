"""Pydantic schemas for Cortex API."""
from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class BlockItem(BaseModel):
    id: str = Field(..., max_length=128)
    type: str = Field(default="paragraph", max_length=32)
    content: str = Field(default="", max_length=100000)
    checked: Optional[bool] = None
    language: Optional[str] = Field(default=None, max_length=32)
    details: Optional[str] = Field(default=None, max_length=50000)
    caption: Optional[str] = Field(default=None, max_length=512)
    rows: Optional[List[List[str]]] = None
    col_widths: Optional[List[int]] = None
    row_heights: Optional[List[int]] = None


class DatabaseTaskItem(BaseModel):
    id: str = Field(..., max_length=128)
    title: str = Field(..., max_length=256)
    status: str = Field(default="To Do", pattern="^(To Do|In Progress|Done)$")
    priority: str = Field(default="Medium", pattern="^(High|Medium|Low)$")
    due_date: str = Field(default="", max_length=32)
    tag: str = Field(default="general", max_length=64)
    notes: str = Field(default="", max_length=4000)


class PageCreateRequest(BaseModel):
    title: str = Field(default="Untitled", max_length=256)
    icon: str = Field(default="📝", max_length=32)
    page_type: str = Field(default="note", pattern="^(note|database|daily)$")
    cover_gradient: Optional[str] = Field(default=None, max_length=128)
    parent_id: Optional[int] = None
    blocks: List[BlockItem] = Field(default_factory=list)
    database_items: List[DatabaseTaskItem] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)
    is_pinned: bool = False


class PageUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=256)
    icon: Optional[str] = Field(default=None, max_length=32)
    page_type: Optional[str] = Field(default=None, pattern="^(note|database|daily)$")
    cover_gradient: Optional[str] = Field(default=None, max_length=128)
    parent_id: Optional[int] = None
    blocks: Optional[List[BlockItem]] = None
    database_items: Optional[List[DatabaseTaskItem]] = None
    tags: Optional[List[str]] = None
    is_pinned: Optional[bool] = None


class DailyNoteRequest(BaseModel):
    date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class RagAskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=2000)
    top_k: int = Field(default=4, ge=1, le=10)


class BlockAssistRequest(BaseModel):
    action: str = Field(..., pattern="^(summarize|action_items|flashcards|polish|auto_link)$")
    text: str = Field(..., min_length=1, max_length=20000)
    page_id: Optional[int] = None


class TextImportRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=256)
    raw_text: str = Field(..., min_length=10, max_length=200000)
    icon: str = Field(default="📥", max_length=32)
    parent_id: Optional[int] = None


class FlashcardCreateRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1000)
    answer: str = Field(..., min_length=2, max_length=4000)
    page_id: Optional[int] = None
    page_title: str = Field(default="Workspace", max_length=256)


class FlashcardReviewRequest(BaseModel):
    rating: str = Field(..., pattern="^(again|hard|good|easy)$")


class SettingsUpdateRequest(BaseModel):
    provider: str = Field(..., pattern="^(local|gemini|openai)$")
    model_name: str = Field(default="gemini-2.5-flash", min_length=1, max_length=128)
    api_key: Optional[str] = Field(default=None, max_length=512)
