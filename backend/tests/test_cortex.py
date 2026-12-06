"""Pytest suite for Cortex v2.1: security hardening, Trash, SM-2, image uploads, ZIP backup & streaming RAG."""
from __future__ import annotations

import io
import os
import zipfile

from fastapi.testclient import TestClient

from backend.app.db import AppSettings, SessionLocal, _decrypt_secret
from backend.app.main import app


def test_seed_pages_database_duplicate_and_trash_restore() -> None:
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

        dup = client.post(f"/api/pages/{new_id}/duplicate")
        assert dup.status_code == 200
        dup_id = dup.json()["page"]["id"]
        assert dup.json()["page"]["title"] == "Test Note Graph (Copy)"

        # Soft delete -> Trash -> Restore -> Permanent delete
        assert client.delete(f"/api/pages/{new_id}").status_code == 200
        trash = client.get("/api/trash").json()["pages"]
        assert any(t["id"] == new_id for t in trash)
        restored = client.post(f"/api/pages/{new_id}/restore")
        assert restored.status_code == 200
        assert restored.json()["page"]["id"] == new_id

        assert client.delete(f"/api/pages/{new_id}?permanent=true").status_code == 200
        assert client.delete(f"/api/pages/{dup_id}?permanent=true").status_code == 200


def test_daily_note_and_kanban_database_crud() -> None:
    with TestClient(app) as client:
        d_res = client.post("/api/pages/daily", json={"date": "2026-12-06"})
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
                    {"id": "k1", "title": "Ship Cortex v2.1", "status": "In Progress", "priority": "High", "tag": "release"}
                ],
            },
        )
        assert db_page.status_code == 200
        db_id = db_page.json()["page"]["id"]
        assert db_page.json()["page"]["database_items"][0]["status"] == "In Progress"

        client.delete(f"/api/pages/{daily_id}?permanent=true")
        client.delete(f"/api/pages/{db_id}?permanent=true")


def test_knowledge_graph_streaming_rag_and_sm2_flashcards() -> None:
    with TestClient(app) as client:
        g = client.get("/api/graph").json()
        assert g["stats"]["node_count"] >= 7
        assert g["stats"]["explicit_edges"] >= 4

        rag = client.post("/api/rag/ask", json={"question": "What is ADWIN concept drift?", "top_k": 3}).json()
        assert rag["mode"] == "local"
        assert len(rag["citations"]) >= 1

        stream_res = client.post("/api/rag/ask/stream", json={"question": "What is ADWIN concept drift?", "top_k": 3})
        assert stream_res.status_code == 200
        assert '"type": "citations"' in stream_res.text
        assert '"type": "done"' in stream_res.text

        cards = client.get("/api/flashcards").json()["cards"]
        assert len(cards) >= 3
        cid = cards[0]["id"]
        rev = client.post(f"/api/flashcards/{cid}/review", json={"rating": "good"})
        assert rev.status_code == 200
        card_out = rev.json()["card"]
        assert card_out["mastery"] >= 1
        assert card_out["interval_days"] >= 1
        assert card_out["repetitions"] >= 1
        assert "next_review_at" in card_out


def test_security_cors_uploads_encryption_and_vault_export() -> None:
    with TestClient(app) as client:
        # 1. Strict CORS rejects unknown evil origin
        cors_res = client.options(
            "/api/pages",
            headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
        )
        assert cors_res.headers.get("access-control-allow-origin") != "*"
        assert cors_res.headers.get("access-control-allow-origin") != "https://evil.example"

        # 2. Optional token middleware protection
        os.environ["CORTEX_API_TOKEN"] = "secret-test-token"
        try:
            unauth = client.get("/api/pages")
            assert unauth.status_code == 401
            auth_ok = client.get("/api/pages", headers={"X-Cortex-Token": "secret-test-token"})
            assert auth_ok.status_code == 200
        finally:
            os.environ.pop("CORTEX_API_TOKEN", None)

        # 3. API Key encrypted at rest in SQLite
        upd = client.put(
            "/api/settings",
            json={"provider": "gemini", "model_name": "gemini-2.5-flash", "api_key": "AIzaSyTestSecretKey1234"},
        )
        assert upd.status_code == 200
        assert upd.json()["has_api_key"] is True
        with SessionLocal() as db:
            row = db.query(AppSettings).filter(AppSettings.id == 1).first()
            assert row is not None
            assert row.api_key.startswith("enc:")
            assert _decrypt_secret(row.api_key) == "AIzaSyTestSecretKey1234"
        # Reset back to clean local mode
        client.put("/api/settings", json={"provider": "local", "model_name": "gemini-2.5-flash", "api_key": ""})

        # 4. Reject bad file extensions & fake PDF headers
        bad_ext = client.post("/api/import/file", files={"file": ("malware.exe", b"MZ...", "application/octet-stream")})
        assert bad_ext.status_code == 400
        bad_pdf = client.post("/api/import/file", files={"file": ("fake.pdf", b"not a pdf", "application/pdf")})
        assert bad_pdf.status_code == 400

        # 5. Valid PNG image upload & path-traversal safety
        bad_img = client.post("/api/uploads/image", files={"file": ("x.png", b"not-png", "image/png")})
        assert bad_img.status_code == 400
        one_px_png = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4"
            b"\x00\x00\x00\rIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        good_img = client.post("/api/uploads/image", files={"file": ("shot.png", one_px_png, "image/png")})
        assert good_img.status_code == 200
        img_url = good_img.json()["url"]
        fetched_img = client.get(img_url)
        assert fetched_img.status_code == 200
        assert fetched_img.headers.get("x-content-type-options") == "nosniff"
        assert client.get("/api/uploads/..secret.png").status_code in (400, 404)

        # 6. Full Vault ZIP export
        zip_res = client.get("/api/export/vault")
        assert zip_res.status_code == 200
        zf = zipfile.ZipFile(io.BytesIO(zip_res.content))
        names = zf.namelist()
        assert "vault_backup.json" in names
        assert "flashcards.json" in names
        assert any(n.startswith("notes/") and n.endswith(".md") for n in names)
