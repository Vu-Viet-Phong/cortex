"""Pytest suite for Cortex v2: pages, Kanban databases, Daily Note, WikiLinks, Graph, RAG & Flashcards."""
from __future__ import annotations

from fastapi.testclient import TestClient

from backend.app.main import app


def test_seed_pages_database_and_wikilinks() -> None:
    with TestClient(app) as client:
        res = client.get("/api/pages")
        assert res.status_code == 200
        pages = res.json()["pages"]
        assert len(pages) >= 7
        assert any(p["page_type"] == "database" for p in pages)

        created = client.post(
            "/api/pages",
            json={
                "title": "Test Note Graph",
                "icon": "🧪",
                "blocks": [
                    {"id": "b1", "type": "paragraph", "content": "Connected to [[Welcome to Cortex]] #testing"}
                ],
            },
        )
        assert created.status_code == 200
        new_id = created.json()["page"]["id"]
        assert "testing" in created.json()["page"]["tags"]
        assert any(o["title"] == "Welcome to Cortex" for o in created.json()["page"]["outgoing_links"])
        assert client.delete(f"/api/pages/{new_id}").status_code == 200


def test_daily_note_and_kanban_database_crud() -> None:
    with TestClient(app) as client:
        d_res = client.post("/api/pages/daily")
        assert d_res.status_code == 200
        daily_id = d_res.json()["page"]["id"]
        assert d_res.json()["page"]["page_type"] == "daily"

        db_page = client.post(
            "/api/pages",
            json={
                "title": "Sprint Board",
                "icon": "📋",
                "page_type": "database",
                "database_items": [
                    {"id": "k1", "title": "Ship Cortex v2", "status": "In Progress", "priority": "High", "tag": "release"}
                ],
            },
        )
        assert db_page.status_code == 200
        db_id = db_page.json()["page"]["id"]
        assert db_page.json()["page"]["database_items"][0]["status"] == "In Progress"

        client.delete(f"/api/pages/{daily_id}")
        client.delete(f"/api/pages/{db_id}")


def test_knowledge_graph_hybrid_rag_and_flashcards() -> None:
    with TestClient(app) as client:
        g = client.get("/api/graph").json()
        assert g["stats"]["node_count"] >= 7
        assert g["stats"]["explicit_edges"] >= 4

        rag = client.post("/api/rag/ask", json={"question": "What is ADWIN concept drift?", "top_k": 3}).json()
        assert rag["mode"] == "local"
        assert len(rag["citations"]) >= 1

        cards = client.get("/api/flashcards").json()["cards"]
        assert len(cards) >= 3
        cid = cards[0]["id"]
        rev = client.post(f"/api/flashcards/{cid}/review", json={"rating": "good"})
        assert rev.status_code == 200
        assert rev.json()["card"]["mastery"] >= 1


def test_inline_ai_assist_and_markdown_import() -> None:
    with TestClient(app) as client:
        assist = client.post(
            "/api/ai/assist",
            json={
                "action": "auto_link",
                "text": "We should optimize SQL Query Optimization and review FastAPI Architecture Notes.",
            },
        )
        assert assist.status_code == 200
        assert "[[SQL Query Optimization]]" in assist.json()["result"]

        imp = client.post(
            "/api/import/text",
            json={
                "title": "Quick Imported Idea",
                "raw_text": "# Heading\n- First bullet point\n- [ ] Action item one",
            },
        )
        assert imp.status_code == 200
        imp_id = imp.json()["page"]["id"]
        assert len(imp.json()["page"]["blocks"]) == 3
        client.delete(f"/api/pages/{imp_id}")
