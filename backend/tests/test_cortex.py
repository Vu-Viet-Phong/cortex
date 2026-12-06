"""Pytest suite for Cortex pages, WikiLinks, Knowledge Graph, Hybrid RAG, and AI Assist."""
from __future__ import annotations

from fastapi.testclient import TestClient

from backend.app.main import app


def test_seed_pages_and_wikilink_backlinks() -> None:
    with TestClient(app) as client:
        res = client.get("/api/pages")
        assert res.status_code == 200
        pages = res.json()["pages"]
        assert len(pages) >= 6

        # Create a note linking to Welcome to Cortex via [[WikiLink]]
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

        # Clean up
        assert client.delete(f"/api/pages/{new_id}").status_code == 200


def test_knowledge_graph_and_hybrid_rag() -> None:
    with TestClient(app) as client:
        graph_res = client.get("/api/graph")
        assert graph_res.status_code == 200
        g = graph_res.json()
        assert g["stats"]["node_count"] >= 6
        assert g["stats"]["explicit_edges"] >= 4

        rag_res = client.post("/api/rag/ask", json={"question": "What is ADWIN concept drift?", "top_k": 3})
        assert rag_res.status_code == 200
        rag = rag_res.json()
        assert rag["mode"] == "local"
        assert len(rag["citations"]) >= 1
        assert any("Concept Drift" in c["page_title"] for c in rag["citations"])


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
