"""Tests for Phase 2 mock interviews, resume bullet tailoring, and PDF report export."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_phase2.db"
    monkeypatch.setenv("SKILLGRAPH_DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("SKILLGRAPH_EMBEDDING_BACKEND", "tfidf")

    from app.core.config import get_settings
    from app.services.matcher import get_embedder

    get_settings.cache_clear()
    get_embedder.cache_clear()

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


def test_mock_interview_generate_evaluate_and_stats(client: TestClient) -> None:
    gen_res = client.post(
        "/api/v1/interview/generate",
        json={
            "target_role_id": "backend_engineer",
            "missing_skill_ids": ["docker", "postgresql"],
            "matched_skill_ids": ["python"],
            "limit": 4,
        },
    )
    assert gen_res.status_code == 200
    questions = gen_res.json()
    assert len(questions) == 4
    assert questions[0]["is_gap_skill"] is True

    target_q = questions[0]
    eval_res = client.post(
        "/api/v1/interview/evaluate",
        json={
            "question_id": target_q["id"],
            "target_role_id": "backend_engineer",
            "user_answer": (
                "Multi-stage Dockerfiles separate build dependencies from runtime artifacts to reduce image size. "
                "Layer caching works by copying requirements before source code."
            ),
        },
    )
    assert eval_res.status_code == 200
    eval_data = eval_res.json()
    assert 0 <= eval_data["score"] <= 100
    assert eval_data["sample_answer"]

    stats_res = client.get("/api/v1/interview/stats")
    assert stats_res.status_code == 200
    assert stats_res.json()["total_attempts"] >= 1


def test_bullet_tailor_and_pdf_report_export(client: TestClient) -> None:
    resume_text = (
        "Third-year CSE student. Built REST APIs with Python and FastAPI, "
        "used Git and SQL for academic coursework."
    )
    tailor_res = client.post(
        "/api/v1/tailor",
        json={"resume_text": resume_text, "target_role_id": "backend_engineer"},
    )
    assert tailor_res.status_code == 200
    tailor_data = tailor_res.json()
    assert "built" in tailor_data["detected_action_verbs"]
    assert len(tailor_data["suggestions"]) >= 3

    analysis_res = client.post(
        "/api/v1/analyze/text",
        json={"resume_text": resume_text, "target_role_id": "backend_engineer"},
    )
    assert analysis_res.status_code == 200

    pdf_res = client.post("/api/v1/report/pdf", json=analysis_res.json())
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF")
