"""End-to-end API tests using FastAPI TestClient."""

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_skillgraph.db"
    monkeypatch.setenv("SKILLGRAPH_DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("SKILLGRAPH_EMBEDDING_BACKEND", "tfidf")

    # Clear cached settings/embedder so test env vars take effect
    from app.core.config import get_settings
    from app.services.matcher import get_embedder

    get_settings.cache_clear()
    get_embedder.cache_clear()

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


def test_health_and_roles(client: TestClient) -> None:
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    roles = client.get("/api/v1/roles")
    assert roles.status_code == 200
    assert len(roles.json()) >= 6


def test_analyze_text_simulate_and_history_flow(client: TestClient) -> None:
    analyze_res = client.post(
        "/api/v1/analyze/text",
        json={
            "candidate_label": "CSE 3rd Year",
            "target_role_id": "backend_engineer",
            "resume_text": (
                "Third-year CSE student experienced with Python, SQL, Git, and REST APIs. "
                "Built academic projects using FastAPI and solved 200+ DSA problems."
            ),
        },
    )
    assert analyze_res.status_code == 200
    data = analyze_res.json()
    assert data["target_role_id"] == "backend_engineer"
    assert "python" in data["matched_skill_ids"]
    assert "docker" in data["missing_skill_ids"]
    assert len(data["roadmap"]) >= 1
    assert data["skill_graph"]["is_acyclic"] is True

    sim_res = client.post(
        "/api/v1/simulate",
        json={
            "current_skill_ids": data["matched_skill_ids"],
            "simulated_add_skill_ids": ["docker", "postgresql"],
            "target_role_id": "backend_engineer",
        },
    )
    assert sim_res.status_code == 200
    sim_data = sim_res.json()
    assert sim_data["projected_readiness"] > sim_data["baseline_readiness"]
    assert sim_data["readiness_delta"] > 0

    history_res = client.get("/api/v1/history")
    assert history_res.status_code == 200
    assert len(history_res.json()) >= 1
