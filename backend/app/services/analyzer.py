"""Orchestrator service tying together NLP extraction, matching, DAG roadmaps, and DB persistence."""

from sqlalchemy.orm import Session

from app.models.entities import AnalysisRecord
from app.schemas.analysis import (
    AnalysisHistoryItem,
    AnalysisResponse,
    ExtractedSkill,
    SimulateRequest,
    SimulateResponse,
)
from app.services.extractor import get_skill_extractor
from app.services.graph_engine import get_graph_engine
from app.services.matcher import compute_hybrid_score, get_embedder, rank_roles
from app.services.taxonomy import RoleSpec, get_roles_catalog, get_skill_taxonomy


def _resolve_target_requirements(
    target_role_id: str,
    job_description: str | None,
) -> tuple[RoleSpec, dict[str, float], str, list[ExtractedSkill]]:
    """Build weighted skill requirements from a target role and optional custom JD."""
    roles = get_roles_catalog()
    role = roles.get(target_role_id) or next(iter(roles.values()))
    taxonomy = get_skill_taxonomy()
    extractor = get_skill_extractor()

    if job_description and job_description.strip():
        jd_skills = extractor.extract(job_description)
        weights: dict[str, float] = {}
        for skill in jd_skills:
            # Blend role importance if the JD skill also belongs to the selected role
            base_weight = role.required_skills.get(skill.id, 0.85)
            weights[skill.id] = max(0.75, base_weight)
        # If JD was very sparse and yielded no taxonomy skills, fall back to role template
        if not weights:
            weights = dict(role.required_skills)
            jd_skills = _skills_from_weights(weights, taxonomy)
        target_text = f"{role.title}. {job_description}"
        return role, weights, target_text, jd_skills

    weights = dict(role.required_skills)
    jd_skills = _skills_from_weights(weights, taxonomy)
    target_text = f"{role.title}. {role.description} {role.sample_jd}"
    return role, weights, target_text, jd_skills


def _skills_from_weights(weights: dict[str, float], taxonomy: dict) -> list[ExtractedSkill]:
    items: list[ExtractedSkill] = []
    for skill_id, weight in weights.items():
        spec = taxonomy.get(skill_id)
        if spec:
            items.append(
                ExtractedSkill(
                    id=spec.id,
                    name=spec.name,
                    category=spec.category,
                    confidence=round(min(1.0, weight), 2),
                    matched_aliases=[spec.name],
                )
            )
    items.sort(key=lambda item: (-item.confidence, item.name.lower()))
    return items


def run_analysis(
    db: Session,
    resume_text: str,
    target_role_id: str,
    job_description: str | None = None,
    candidate_label: str = "Student Profile",
) -> AnalysisResponse:
    """Execute end-to-end resume analysis, persist summary, and return full payload."""
    taxonomy = get_skill_taxonomy()
    roles_catalog = get_roles_catalog()
    extractor = get_skill_extractor()
    embedder = get_embedder()
    graph_engine = get_graph_engine()

    extracted = extractor.extract(resume_text)
    candidate_ids = {skill.id for skill in extracted}

    role, required_weights, target_text, jd_required_skills = _resolve_target_requirements(
        target_role_id=target_role_id,
        job_description=job_description,
    )

    scores = compute_hybrid_score(
        resume_text=resume_text,
        target_text=target_text,
        candidate_skill_ids=candidate_ids,
        required_weights=required_weights,
        embedder=embedder,
    )

    matched_ids = sorted(sid for sid in required_weights if sid in candidate_ids)
    missing_ids = sorted(sid for sid in required_weights if sid not in candidate_ids)

    roadmap, skill_graph = graph_engine.build_roadmap_and_subgraph(
        candidate_skill_ids=candidate_ids,
        required_weights=required_weights,
    )
    total_hours = sum(step.estimated_hours for step in roadmap)

    role_recommendations = rank_roles(
        resume_text=resume_text,
        candidate_skill_ids=candidate_ids,
        roles_catalog=roles_catalog,
        taxonomy=taxonomy,
        embedder=embedder,
    )

    record = AnalysisRecord(
        candidate_label=candidate_label.strip() or "Student Profile",
        target_role_id=role.id,
        target_role_title=role.title,
        readiness_score=scores.readiness_score,
        semantic_similarity=scores.semantic_similarity,
        skill_coverage_score=scores.weighted_skill_coverage,
        matched_count=len(matched_ids),
        missing_count=len(missing_ids),
        extracted_skills=sorted(candidate_ids),
        missing_skills=missing_ids,
        resume_excerpt=resume_text[:400],
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return AnalysisResponse(
        analysis_id=record.id,
        candidate_label=record.candidate_label,
        target_role_id=role.id,
        target_role_title=role.title,
        scores=scores,
        extracted_skills=extracted,
        jd_required_skills=jd_required_skills,
        matched_skill_ids=matched_ids,
        missing_skill_ids=missing_ids,
        roadmap=roadmap,
        total_learning_hours=total_hours,
        skill_graph=skill_graph,
        role_recommendations=role_recommendations,
        created_at=record.created_at,
    )


def simulate_skill_addition(payload: SimulateRequest) -> SimulateResponse:
    """Simulate readiness improvement if a student masters additional skills."""
    taxonomy = get_skill_taxonomy()
    roles_catalog = get_roles_catalog()
    embedder = get_embedder()

    role, required_weights, target_text, _ = _resolve_target_requirements(
        target_role_id=payload.target_role_id,
        job_description=payload.job_description,
    )

    baseline_ids = {sid for sid in payload.current_skill_ids if sid in taxonomy}
    added_ids = {sid for sid in payload.simulated_add_skill_ids if sid in taxonomy}
    projected_ids = baseline_ids | added_ids

    baseline_text = " ".join(taxonomy[sid].name for sid in sorted(baseline_ids))
    projected_text = " ".join(taxonomy[sid].name for sid in sorted(projected_ids))

    baseline_score = compute_hybrid_score(
        resume_text=baseline_text,
        target_text=target_text,
        candidate_skill_ids=baseline_ids,
        required_weights=required_weights,
        embedder=embedder,
    )
    projected_score = compute_hybrid_score(
        resume_text=projected_text,
        target_text=target_text,
        candidate_skill_ids=projected_ids,
        required_weights=required_weights,
        embedder=embedder,
    )

    remaining_missing = sorted(sid for sid in required_weights if sid not in projected_ids)
    updated_roles = rank_roles(
        resume_text=projected_text,
        candidate_skill_ids=projected_ids,
        roles_catalog=roles_catalog,
        taxonomy=taxonomy,
        embedder=embedder,
    )

    return SimulateResponse(
        target_role_id=role.id,
        baseline_readiness=baseline_score.readiness_score,
        projected_readiness=projected_score.readiness_score,
        readiness_delta=round(projected_score.readiness_score - baseline_score.readiness_score, 1),
        newly_unlocked_skills=sorted(added_ids - baseline_ids),
        remaining_missing_skills=remaining_missing,
        updated_role_recommendations=updated_roles,
    )


def list_analysis_history(db: Session, limit: int = 15) -> list[AnalysisHistoryItem]:
    """Return recent analysis history rows ordered newest-first."""
    rows = (
        db.query(AnalysisRecord)
        .order_by(AnalysisRecord.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        AnalysisHistoryItem(
            id=row.id,
            candidate_label=row.candidate_label,
            target_role_id=row.target_role_id,
            target_role_title=row.target_role_title,
            readiness_score=row.readiness_score,
            matched_count=row.matched_count,
            missing_count=row.missing_count,
            created_at=row.created_at,
        )
        for row in rows
    ]
