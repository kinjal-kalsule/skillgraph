"""Hybrid semantic + TF-IDF + weighted skill matching engine."""

from functools import lru_cache
import logging

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.core.config import get_settings
from app.schemas.analysis import RoleRecommendation, ScoreBreakdown
from app.services.taxonomy import RoleSpec, SkillSpec, get_roles_catalog, get_skill_taxonomy


logger = logging.getLogger(__name__)


class SemanticEmbedder:
    """Lazy-loading SentenceTransformer encoder with TF-IDF fallback."""

    def __init__(self, backend_mode: str, model_name: str) -> None:
        self.backend_mode = backend_mode.lower()
        self.model_name = model_name
        self._model = None
        self._attempted_load = False
        self.active_backend = "tfidf-fallback"

    def _ensure_model(self) -> None:
        if self._attempted_load:
            return
        self._attempted_load = True

        if self.backend_mode == "tfidf":
            self.active_backend = "tfidf"
            return

        try:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(self.model_name)
            self.active_backend = "sbert"
        except Exception as exc:
            if self.backend_mode == "sbert":
                raise RuntimeError(f"Failed to load SentenceTransformer '{self.model_name}': {exc}") from exc
            logger.warning("SentenceTransformer unavailable (%s); falling back to TF-IDF.", exc)
            self._model = None
            self.active_backend = "tfidf-fallback"

    def similarity(self, text_a: str, text_b: str) -> tuple[float, str]:
        """Return cosine similarity in [0.0, 1.0] and active backend label."""
        if not text_a.strip() or not text_b.strip():
            return 0.0, self.active_backend

        self._ensure_model()
        if self._model is not None:
            embeddings = self._model.encode([text_a, text_b], normalize_embeddings=True)
            sim = float(np.dot(embeddings[0], embeddings[1]))
            return max(0.0, min(1.0, sim)), self.active_backend

        return tfidf_cosine(text_a, text_b), self.active_backend


def tfidf_cosine(text_a: str, text_b: str) -> float:
    """Compute Scikit-learn TF-IDF cosine similarity between two texts."""
    if not text_a.strip() or not text_b.strip():
        return 0.0
    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
    try:
        matrix = vectorizer.fit_transform([text_a, text_b])
    except ValueError:
        return 0.0
    score = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
    return max(0.0, min(1.0, score))


def compute_weighted_coverage(
    candidate_skill_ids: set[str],
    required_weights: dict[str, float],
) -> float:
    """Compute weighted skill coverage percentage in [0, 100]."""
    if not required_weights:
        return 0.0
    total_weight = sum(required_weights.values())
    if total_weight <= 0:
        return 0.0
    matched_weight = sum(
        weight for skill_id, weight in required_weights.items() if skill_id in candidate_skill_ids
    )
    return round((matched_weight / total_weight) * 100.0, 1)


def compute_hybrid_score(
    resume_text: str,
    target_text: str,
    candidate_skill_ids: set[str],
    required_weights: dict[str, float],
    embedder: SemanticEmbedder,
) -> ScoreBreakdown:
    """Blend weighted skill coverage, SBERT semantic similarity, and TF-IDF overlap."""
    coverage_pct = compute_weighted_coverage(candidate_skill_ids, required_weights)
    semantic_raw, backend = embedder.similarity(resume_text, target_text)
    tfidf_raw = tfidf_cosine(resume_text, target_text)

    semantic_pct = round(semantic_raw * 100.0, 1)
    tfidf_pct = round(tfidf_raw * 100.0, 1)

    readiness = round(0.55 * coverage_pct + 0.30 * semantic_pct + 0.15 * tfidf_pct, 1)
    return ScoreBreakdown(
        readiness_score=min(100.0, max(0.0, readiness)),
        weighted_skill_coverage=coverage_pct,
        semantic_similarity=semantic_pct,
        tfidf_overlap=tfidf_pct,
        embedding_backend=backend,
    )


def rank_roles(
    resume_text: str,
    candidate_skill_ids: set[str],
    roles_catalog: dict[str, RoleSpec],
    taxonomy: dict[str, SkillSpec],
    embedder: SemanticEmbedder,
) -> list[RoleRecommendation]:
    """Rank all industry roles by hybrid readiness score."""
    recommendations: list[RoleRecommendation] = []
    for role in roles_catalog.values():
        role_skill_text = " ".join(
            taxonomy[sid].name for sid in role.required_skills if sid in taxonomy
        )
        reference_text = f"{role.title}. {role.description} {role.sample_jd} {role_skill_text}"
        breakdown = compute_hybrid_score(
            resume_text=resume_text,
            target_text=reference_text,
            candidate_skill_ids=candidate_skill_ids,
            required_weights=role.required_skills,
            embedder=embedder,
        )
        matched = [sid for sid in role.required_skills if sid in candidate_skill_ids]
        missing = [sid for sid in role.required_skills if sid not in candidate_skill_ids]
        recommendations.append(
            RoleRecommendation(
                role_id=role.id,
                title=role.title,
                description=role.description,
                fit_score=breakdown.readiness_score,
                weighted_coverage=breakdown.weighted_skill_coverage,
                semantic_similarity=breakdown.semantic_similarity,
                matched_skills=matched,
                missing_skills=missing,
            )
        )

    recommendations.sort(key=lambda r: (-r.fit_score, -r.weighted_coverage, r.title))
    return recommendations


@lru_cache
def get_embedder() -> SemanticEmbedder:
    """Return cached SemanticEmbedder configured via settings."""
    settings = get_settings()
    return SemanticEmbedder(
        backend_mode=settings.embedding_backend,
        model_name=settings.sbert_model_name,
    )
