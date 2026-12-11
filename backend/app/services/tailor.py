"""Resume bullet tailoring and ATS keyword alignment suggestions."""

import re

from app.schemas.phase2 import BulletSuggestion, BulletTailorRequest, BulletTailorResponse
from app.services.analyzer import _resolve_target_requirements
from app.services.extractor import get_skill_extractor
from app.services.taxonomy import get_skill_taxonomy


STRONG_ACTION_VERBS = (
    "architected",
    "automated",
    "built",
    "deployed",
    "designed",
    "developed",
    "engineered",
    "implemented",
    "improved",
    "integrated",
    "optimized",
    "reduced",
    "scaled",
)

SKILL_BULLET_TEMPLATES: dict[str, str] = {
    "python": "Engineered modular Python services with strict type annotations and automated validation, reducing runtime errors across core workflows.",
    "fastapi": "Designed high-throughput REST APIs using FastAPI and Pydantic schemas, documenting endpoints via OpenAPI and cutting response latency by X%.",
    "postgresql": "Modeled normalized PostgreSQL schemas with targeted B-Tree indexes and EXPLAIN ANALYZE query tuning, improving read latency by X%.",
    "docker": "Containerized backend and frontend services using multi-stage Dockerfiles and Docker Compose healthchecks for reproducible one-command deployments.",
    "redis": "Implemented Redis cache-aside caching with bounded TTLs to offload hot database queries and improve p95 API latency.",
    "testing": "Built automated pytest unit and integration test suites using isolated fixtures, achieving X% coverage on critical API routes.",
    "ci_cd": "Configured GitHub Actions CI workflows to run automated tests and production builds on every pull request before merging to main.",
    "react": "Built an interactive React.js + TypeScript dashboard with memoized state updates and reusable visualization components.",
    "typescript": "Adopted strict TypeScript interfaces and discriminated unions across API clients to catch contract mismatches at compile time.",
    "spacy": "Implemented NLP skill extraction pipelines using spaCy PhraseMatcher and canonical alias rules to normalize unstructured resume text.",
    "sentence_transformers": "Developed semantic similarity matching with Sentence Transformers (all-MiniLM-L6-v2) blended with TF-IDF weighting for explainable ranking.",
    "scikit_learn": "Built Scikit-learn TF-IDF vectorization and cosine-similarity scoring pipelines evaluated with Precision, Recall, and F1 benchmarks.",
    "system_design": "Applied caching, stateless API design, and rate-limiting patterns to support scalable concurrent request handling.",
}


def tailor_resume_bullets(payload: BulletTailorRequest) -> BulletTailorResponse:
    """Analyze resume text for action verbs, metrics, and role-aligned bullet templates."""
    taxonomy = get_skill_taxonomy()
    extractor = get_skill_extractor()

    resume_skills = {s.id for s in extractor.extract(payload.resume_text)}
    role, required_weights, _, _ = _resolve_target_requirements(
        target_role_id=payload.target_role_id,
        job_description=payload.job_description,
    )

    text_lower = payload.resume_text.lower()
    detected_verbs = [
        verb for verb in STRONG_ACTION_VERBS if re.search(rf"\b{verb}\b", text_lower)
    ]
    has_metrics = bool(re.search(r"\b\d+(?:\.\d+)?%|\b\d+\+|\b\d+x\b|\bms\b", text_lower))

    sorted_req = sorted(required_weights.items(), key=lambda kv: (-kv[1], kv[0]))
    ats_present = [taxonomy[sid].name for sid, _ in sorted_req if sid in resume_skills and sid in taxonomy]
    ats_missing = [taxonomy[sid].name for sid, _ in sorted_req if sid not in resume_skills and sid in taxonomy]

    suggestions: list[BulletSuggestion] = []
    # 1. Suggest strengthening bullets for top matched skills
    for sid, _ in sorted_req:
        if sid in resume_skills and sid in taxonomy and len(suggestions) < 3:
            spec = taxonomy[sid]
            template = SKILL_BULLET_TEMPLATES.get(
                sid,
                f"Applied {spec.name} in production-style project modules with clean documentation and measurable latency/reliability improvements.",
            )
            suggestions.append(
                BulletSuggestion(
                    focus_skill_id=sid,
                    focus_skill_name=spec.name,
                    category=spec.category,
                    action_type="strengthen_existing",
                    rationale=f"You already list {spec.name}—quantify impact and pair it with architectural context for {role.title} ATS screening.",
                    suggested_bullet=template,
                )
            )

    # 2. Suggest project-backed bullets to unlock once top gap skills are learned
    for sid, _ in sorted_req:
        if sid not in resume_skills and sid in taxonomy and len(suggestions) < 6:
            spec = taxonomy[sid]
            template = SKILL_BULLET_TEMPLATES.get(
                sid,
                f"Integrated {spec.name} into an end-to-end project workflow, verifying reliability via automated tests and benchmarks.",
            )
            suggestions.append(
                BulletSuggestion(
                    focus_skill_id=sid,
                    focus_skill_name=spec.name,
                    category=spec.category,
                    action_type="build_and_add",
                    rationale=f"High-priority {role.title} gap—build a concrete mini-feature using {spec.name} before adding this bullet.",
                    suggested_bullet=template,
                )
            )

    return BulletTailorResponse(
        target_role_id=role.id,
        target_role_title=role.title,
        detected_action_verbs=detected_verbs,
        has_quantified_metrics=has_metrics,
        ats_keywords_present=ats_present,
        ats_keywords_missing=ats_missing,
        suggestions=suggestions,
    )
