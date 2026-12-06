"""Pydantic schemas for Cortex API."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class BlockItem(BaseModel):
    id: str
    type: str = "paragraph"
    content: str = ""
    checked: Optional[bool] = None
    language: Optional[str] = None
    details: Optional[str] = None
    caption: Optional[str] = None
    rows: Optional[List[List[str]]] = None


class DatabaseTaskItem(BaseModel):
    id: str
    title: str
    status: str = "To Do"  # To Do | In Progress | Done
    priority: str = "Medium"  # High | Medium | Low
    due_date: str = ""
    tag: str = "general"
    notes: str = ""


class PageCreateRequest(BaseModel):
    title: str = Field(default="Untitled", max_length=256)
    icon: str = Field(default="📝", max_length=32)
    page_type: str = Field(default="note", pattern="^(note|database|daily)$")
    cover_gradient: Optional[str] = None
    parent_id: Optional[int] = None
    blocks: List[BlockItem] = Field(default_factory=list)
    database_items: List[DatabaseTaskItem] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)
    is_pinned: bool = False


class PageUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=256)
    icon: Optional[str] = Field(default=None, max_length=32)
    page_type: Optional[str] = Field(default=None, pattern="^(note|database|daily)$")
    cover_gradient: Optional[str] = None
    parent_id: Optional[int] = None
    blocks: Optional[List[BlockItem]] = None
    database_items: Optional[List[DatabaseTaskItem]] = None
    tags: Optional[List[str]] = None
    is_pinned: Optional[bool] = None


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
    icon: str = "📥"
    parent_id: Optional[int] = None


class FlashcardCreateRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1000)
    answer: str = Field(..., min_length=2, max_length=4000)
    page_id: Optional[int] = None
    page_title: str = "Workspace"


class FlashcardReviewRequest(BaseModel):
    rating: str = Field(..., pattern="^(again|hard|good|easy)$")


class SettingsUpdateRequest(BaseModel):
    provider: str = Field(..., pattern="^(local|gemini|openai)$")
    model_name: str = Field(default="gemini-2.5-flash", min_length=1, max_length=128)
    api_key: Optional[str] = None
