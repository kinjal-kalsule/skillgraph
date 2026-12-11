"""Targeted mock interview generator, rubric+semantic evaluator, and stats service."""

import json
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.entities import InterviewAttempt
from app.schemas.phase2 import (
    InterviewEvaluateRequest,
    InterviewEvaluateResponse,
    InterviewGenerateRequest,
    InterviewQuestion,
    InterviewStatsResponse,
    SkillPerformanceStat,
)
from app.services.matcher import get_embedder
from app.services.taxonomy import get_roles_catalog, get_skill_taxonomy


QUESTIONS_PATH = Path(__file__).resolve().parent.parent / "data" / "interview_questions.json"


@lru_cache
def _load_questions() -> dict[str, dict]:
    with QUESTIONS_PATH.open("r", encoding="utf-8") as handle:
        items = json.load(handle)
    return {item["id"]: item for item in items}


def generate_mock_interview(payload: InterviewGenerateRequest) -> list[InterviewQuestion]:
    """Select questions prioritizing detected missing skills, then core role skills."""
    questions = _load_questions()
    taxonomy = get_skill_taxonomy()
    roles = get_roles_catalog()
    role = roles.get(payload.target_role_id)

    missing_set = set(payload.missing_skill_ids)
    matched_set = set(payload.matched_skill_ids)
    role_weights = role.required_skills if role else {}

    def priority_key(item: dict) -> tuple[int, float, str]:
        sid = item["skill_id"]
        is_gap = 0 if sid in missing_set else (1 if sid in role_weights else 2)
        in_matched = 1 if sid in matched_set and sid not in missing_set else 0
        weight = role_weights.get(sid, 0.2)
        return (is_gap, in_matched, -weight, item["id"])

    ranked = sorted(questions.values(), key=priority_key)[: payload.limit]
    return [
        InterviewQuestion(
            id=q["id"],
            skill_id=q["skill_id"],
            skill_name=taxonomy[q["skill_id"]].name if q["skill_id"] in taxonomy else q["skill_id"],
            difficulty=q["difficulty"],
            question=q["question"],
            follow_up=q["follow_up"],
            is_gap_skill=q["skill_id"] in missing_set,
        )
        for q in ranked
    ]


def evaluate_interview_answer(
    db: Session,
    payload: InterviewEvaluateRequest,
) -> InterviewEvaluateResponse:
    """Evaluate a student's written answer using key-concept rubric + semantic alignment."""
    questions = _load_questions()
    question = questions.get(payload.question_id)
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Interview question '{payload.question_id}' not found.",
        )

    answer_lower = payload.user_answer.lower()
    concepts: list[str] = question["key_concepts"]
    covered = [c for c in concepts if c.lower() in answer_lower]
    missed = [c for c in concepts if c.lower() not in answer_lower]

    concept_pct = round((len(covered) / len(concepts)) * 100.0, 1) if concepts else 0.0

    embedder = get_embedder()
    sem_raw, _ = embedder.similarity(payload.user_answer, question["sample_answer"])
    semantic_pct = round(sem_raw * 100.0, 1)

    final_score = round(min(100.0, max(0.0, 0.65 * concept_pct + 0.35 * semantic_pct)), 1)

    if final_score >= 80:
        feedback = "Strong explanation covering the core technical trade-offs clearly."
    elif final_score >= 55:
        feedback = (
            "Good foundation. Strengthen your answer by explicitly addressing: "
            + ", ".join(missed[:3])
            + "."
        )
    else:
        feedback = (
            "Needs deeper technical detail. Focus on key concepts such as "
            + ", ".join(missed[:4])
            + "."
        )

    attempt = InterviewAttempt(
        question_id=question["id"],
        skill_id=question["skill_id"],
        target_role_id=payload.target_role_id,
        user_answer=payload.user_answer,
        score=final_score,
        covered_concepts=covered,
        missed_concepts=missed,
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    return InterviewEvaluateResponse(
        attempt_id=attempt.id,
        question_id=question["id"],
        skill_id=question["skill_id"],
        score=final_score,
        concept_coverage_pct=concept_pct,
        semantic_alignment_pct=semantic_pct,
        covered_concepts=covered,
        missed_concepts=missed,
        feedback=feedback,
        sample_answer=question["sample_answer"],
        follow_up=question["follow_up"],
        created_at=attempt.created_at,
    )


def get_interview_stats(db: Session) -> InterviewStatsResponse:
    """Aggregate mock interview performance across all recorded practice attempts."""
    attempts = db.query(InterviewAttempt).all()
    if not attempts:
        return InterviewStatsResponse(total_attempts=0, average_score=0.0, by_skill=[])

    scores_by_skill: dict[str, list[float]] = defaultdict(list)
    for item in attempts:
        scores_by_skill[item.skill_id].append(item.score)

    by_skill = [
        SkillPerformanceStat(
            skill_id=skill_id,
            attempts=len(vals),
            average_score=round(sum(vals) / len(vals), 1),
        )
        for skill_id, vals in sorted(scores_by_skill.items())
    ]

    avg = round(sum(a.score for a in attempts) / len(attempts), 1)
    return InterviewStatsResponse(
        total_attempts=len(attempts),
        average_score=avg,
        by_skill=by_skill,
    )
