"""Hybrid RAG engine (Local bilingual TF-IDF/SVD + optional Gemini/OpenAI) & PDF/Markdown importer."""
from __future__ import annotations

import io
import re
from typing import Any, Optional

import httpx
import numpy as np
from pypdf import PdfReader
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import Normalizer

from ..db import get_raw_settings


def _chunk_pages(pages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Split each page into focused semantic chunks preserving headings and context."""
    chunks: list[dict[str, Any]] = []
    for p in pages:
        blocks = p.get("blocks", [])
        current_heading = p["title"]
        buf: list[str] = []

        def _flush() -> None:
            text = "\n".join(buf).strip()
            if text:
                chunks.append(
                    {
                        "page_id": p["id"],
                        "page_title": p["title"],
                        "icon": p["icon"],
                        "section": current_heading,
                        "text": text,
                    }
                )
            buf.clear()

        for b in blocks:
            btype = b.get("type", "paragraph")
            content = str(b.get("content", "")).strip()
            if not content:
                continue
            if btype in ("h1", "h2", "h3"):
                _flush()
                current_heading = content
                buf.append(content)
            else:
                buf.append(content)
                if sum(len(x) for x in buf) >= 360:
                    _flush()
        _flush()

        # Fallback if a page only has a title
        if not any(c["page_id"] == p["id"] for c in chunks):
            chunks.append(
                {
                    "page_id": p["id"],
                    "page_title": p["title"],
                    "icon": p["icon"],
                    "section": p["title"],
                    "text": p["title"],
                }
            )
    return chunks


def retrieve_relevant_chunks(
    question: str,
    pages: list[dict[str, Any]],
    top_k: int = 4,
) -> list[dict[str, Any]]:
    """Retrieve Top-K chunks using hybrid word + char_wb TF-IDF + SVD semantic similarity."""
    chunks = _chunk_pages(pages)
    if not chunks:
        return []

    corpus = [f"{c['page_title']} — {c['section']}\n{c['text']}" for c in chunks]
    all_docs = corpus + [question]

    word_vec = TfidfVectorizer(ngram_range=(1, 2), max_features=2000)
    char_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=2000)

    w_mat = word_vec.fit_transform(all_docs)
    c_mat = char_vec.fit_transform(all_docs)

    w_sims = cosine_similarity(w_mat[-1], w_mat[:-1]).ravel()
    c_sims = cosine_similarity(c_mat[-1], c_mat[:-1]).ravel()

    # Optional dense SVD projection when enough chunks exist
    if len(chunks) >= 5 and w_mat.shape[1] >= 4:
        n_comp = min(24, len(chunks) - 1, w_mat.shape[1] - 1)
        svd = TruncatedSVD(n_components=max(2, n_comp), random_state=42)
        dense = Normalizer().fit_transform(svd.fit_transform(w_mat))
        s_sims = cosine_similarity(dense[-1:], dense[:-1]).ravel()
    else:
        s_sims = np.zeros_like(w_sims)

    # Exact token overlap bonus
    q_tokens = set(re.findall(r"[\w]{2,}", question.lower()))
    scores = []
    for idx, ch in enumerate(chunks):
        doc_tokens = set(re.findall(r"[\w]{2,}", corpus[idx].lower()))
        overlap = len(q_tokens & doc_tokens) / max(1, len(q_tokens))
        combined = 0.40 * float(c_sims[idx]) + 0.30 * float(w_sims[idx]) + 0.15 * float(s_sims[idx]) + 0.15 * overlap
        scores.append((combined, idx))

    scores.sort(key=lambda x: x[0], reverse=True)
    results = []
    for score, idx in scores[:top_k]:
        ch = chunks[idx]
        results.append(
            {
                "page_id": ch["page_id"],
                "page_title": ch["page_title"],
                "icon": ch["icon"],
                "section": ch["section"],
                "snippet": ch["text"][:320],
                "score": round(float(score), 4),
            }
        )
    return results


def _call_external_llm(provider: str, model_name: str, api_key: str, prompt: str) -> Optional[str]:
    """Call Gemini or OpenAI REST API if configured; returns None on error to allow local fallback."""
    if not api_key:
        return None
    try:
        if provider == "gemini":
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
            resp = httpx.post(
                url,
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=18.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"]
        elif provider == "openai":
            resp = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": model_name or "gpt-4o-mini",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.3,
                },
                timeout=18.0,
            )
            if resp.status_code == 200:
                return resp.json()["choices"][0]["message"]["content"]
    except Exception:
        return None
    return None


def _local_synthesize_answer(question: str, citations: list[dict[str, Any]]) -> str:
    """Create a grounded extractive summary from top retrieved note chunks."""
    if not citations or citations[0]["score"] < 0.03:
        return (
            "I couldn't find strong matches in your current notes for that question. "
            "Try adding more notes or checking different keywords."
        )

    bullets = []
    for i, c in enumerate(citations, start=1):
        clean = " ".join(c["snippet"].split())
        bullets.append(f"**[{i}] {c['icon']} {c['page_title']}** (*{c['section']}*): {clean}")

    return (
        f"Based on **{len(citations)}** relevant sections in your Second Brain:\n\n"
        + "\n\n".join(bullets)
    )


def ask_notes_rag(question: str, pages: list[dict[str, Any]], top_k: int = 4) -> dict[str, Any]:
    """Answer a natural-language question grounded in workspace notes."""
    citations = retrieve_relevant_chunks(question, pages, top_k=top_k)
    provider, model_name, api_key = get_raw_settings()

    used_mode = "local"
    answer: Optional[str] = None

    if provider in ("gemini", "openai") and api_key:
        context_block = "\n\n".join(
            f"[{i}] Title: {c['page_title']} | Section: {c['section']}\n{c['snippet']}"
            for i, c in enumerate(citations, start=1)
        )
        prompt = (
            "You are Cortex, an intelligent personal Second Brain assistant. "
            "Answer the user's question strictly using the note excerpts below. "
            "Cite sources using [1], [2], etc., and reply in the same language as the user's question.\n\n"
            f"NOTES CONTEXT:\n{context_block}\n\nUSER QUESTION: {question}"
        )
        answer = _call_external_llm(provider, model_name, api_key, prompt)
        if answer:
            used_mode = f"{provider} ({model_name})"

    if not answer:
        answer = _local_synthesize_answer(question, citations)

    return {
        "question": question,
        "mode": used_mode,
        "answer": answer,
        "citations": citations,
    }


def run_block_ai_assist(
    action: str,
    text: str,
    pages: list[dict[str, Any]],
    current_page_id: Optional[int] = None,
) -> dict[str, Any]:
    """Perform inline AI assistance (summarize, action_items, flashcards, polish, auto_link)."""
    provider, model_name, api_key = get_raw_settings()
    used_mode = "local"

    if action == "auto_link":
        updated = text
        linked_titles: list[str] = []
        for p in sorted(pages, key=lambda x: len(x["title"]), reverse=True):
            if p["id"] == current_page_id or len(p["title"]) < 4:
                continue
            title = p["title"]
            if f"[[{title}]]" in updated:
                continue
            pattern = re.compile(rf"\b({re.escape(title)})\b", flags=re.IGNORECASE)
            if pattern.search(updated):
                updated = pattern.sub(f"[[{title}]]", updated, count=1)
                linked_titles.append(title)
        return {
            "action": action,
            "mode": "local",
            "result": updated,
            "linked_titles": linked_titles,
        }

    if provider in ("gemini", "openai") and api_key:
        instructions = {
            "summarize": "Summarize the following note content concisely in 3-5 bullet points (match input language).",
            "action_items": "Extract clear, actionable checklist items from the text (one per line, starting with '- [ ] ').",
            "flashcards": "Generate 3-5 concise study Q&A flashcards from the text formatted as 'Q: ... | A: ...'.",
            "polish": "Rewrite the text to be clearer, sharper, and well-structured while keeping all facts.",
        }
        prompt = f"{instructions.get(action, 'Summarize concisely.')}\n\nTEXT:\n{text}"
        ext = _call_external_llm(provider, model_name, api_key, prompt)
        if ext:
            return {"action": action, "mode": f"{provider} ({model_name})", "result": ext.strip()}

    # Local deterministic fallback
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", text) if len(s.strip()) > 12]
    if action == "summarize":
        picked = sentences[:4] if sentences else [text.strip()]
        result = "\n".join(f"- {s}" for s in picked)
    elif action == "action_items":
        picked = sentences[:5] if sentences else [text.strip()]
        result = "\n".join(f"- [ ] Review & act on: {s[:110]}" for s in picked)
    elif action == "flashcards":
        picked = sentences[:4] if sentences else [text.strip()]
        cards = []
        for idx, s in enumerate(picked, start=1):
            head = " ".join(s.split()[:6])
            cards.append(f"Q{idx}: What is the key takeaway about '{head}...'?\nA{idx}: {s}")
        result = "\n\n".join(cards)
    else:  # polish
        result = "\n\n".join(s[0].upper() + s[1:] if len(s) > 1 else s for s in (sentences or [text.strip()]))

    return {"action": action, "mode": used_mode, "result": result}


def parse_markdown_to_blocks(raw_text: str) -> list[dict[str, Any]]:
    """Convert raw markdown / plain text into typed Cortex blocks."""
    blocks: list[dict[str, Any]] = []
    lines = raw_text.splitlines()
    in_code = False
    code_buf: list[str] = []

    for idx, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("```"):
            if in_code:
                blocks.append({"id": f"imp_{idx}", "type": "code", "content": "\n".join(code_buf)})
                code_buf.clear()
                in_code = False
            else:
                in_code = True
            continue
        if in_code:
            code_buf.append(line)
            continue
        if not stripped:
            continue
        if stripped.startswith("### "):
            blocks.append({"id": f"imp_{idx}", "type": "h3", "content": stripped[4:].strip()})
        elif stripped.startswith("## "):
            blocks.append({"id": f"imp_{idx}", "type": "h2", "content": stripped[3:].strip()})
        elif stripped.startswith("# "):
            blocks.append({"id": f"imp_{idx}", "type": "h1", "content": stripped[2:].strip()})
        elif stripped.startswith("- [x] ") or stripped.startswith("- [X] "):
            blocks.append({"id": f"imp_{idx}", "type": "todo", "checked": True, "content": stripped[6:].strip()})
        elif stripped.startswith("- [ ] "):
            blocks.append({"id": f"imp_{idx}", "type": "todo", "checked": False, "content": stripped[6:].strip()})
        elif stripped.startswith("- ") or stripped.startswith("* "):
            blocks.append({"id": f"imp_{idx}", "type": "bullet", "content": stripped[2:].strip()})
        elif stripped.startswith("> "):
            blocks.append({"id": f"imp_{idx}", "type": "quote", "content": stripped[2:].strip()})
        elif stripped == "---":
            blocks.append({"id": f"imp_{idx}", "type": "divider", "content": ""})
        else:
            blocks.append({"id": f"imp_{idx}", "type": "paragraph", "content": stripped})

    if code_buf:
        blocks.append({"id": "imp_code_end", "type": "code", "content": "\n".join(code_buf)})
    return blocks or [{"id": "imp_0", "type": "paragraph", "content": raw_text.strip()}]


def extract_pdf_text(pdf_bytes: bytes, max_pages: int = 25) -> str:
    """Extract clean readable text from an uploaded PDF."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    parts = []
    for page in reader.pages[:max_pages]:
        txt = (page.extract_text() or "").strip()
        if txt:
            parts.append(txt)
    return "\n\n".join(parts)
