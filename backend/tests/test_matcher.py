"""Tests for hybrid weighted skill matching and role ranking."""

from app.services.matcher import SemanticEmbedder, compute_hybrid_score, rank_roles
from app.services.taxonomy import get_roles_catalog, get_skill_taxonomy


def test_hybrid_score_increases_with_matching_skills() -> None:
    embedder = SemanticEmbedder(backend_mode="tfidf", model_name="all-MiniLM-L6-v2")
    weights = {"python": 1.0, "fastapi": 0.9, "postgresql": 0.9, "docker": 0.8}
    jd = "Looking for Python FastAPI PostgreSQL Docker backend engineer."

    weak = compute_hybrid_score("HTML CSS basics", jd, {"html_css"}, weights, embedder)
    strong = compute_hybrid_score(
        "Python FastAPI PostgreSQL Docker backend APIs",
        jd,
        {"python", "fastapi", "postgresql", "docker"},
        weights,
        embedder,
    )

    assert strong.readiness_score > weak.readiness_score
    assert strong.weighted_skill_coverage == 100.0
    assert weak.weighted_skill_coverage == 0.0


def test_role_ranking_prefers_ai_ml_for_ml_profile() -> None:
    embedder = SemanticEmbedder(backend_mode="tfidf", model_name="all-MiniLM-L6-v2")
    ranked = rank_roles(
        resume_text="Python NumPy Pandas Scikit-learn PyTorch spaCy Sentence Transformers NLP FastAPI",
        candidate_skill_ids={
            "python",
            "numpy_pandas",
            "scikit_learn",
            "pytorch",
            "spacy",
            "sentence_transformers",
            "nlp",
            "fastapi",
        },
        roles_catalog=get_roles_catalog(),
        taxonomy=get_skill_taxonomy(),
        embedder=embedder,
    )
    assert ranked[0].role_id == "ai_ml_engineer"
