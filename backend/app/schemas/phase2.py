"""Schemas for Phase 2 mock interviews, resume bullet tailoring, and PDF reports."""

from datetime import datetime

from pydantic import BaseModel, Field


class InterviewQuestion(BaseModel):
    """Targeted technical interview prompt tied to a taxonomy skill."""

    id: str
    skill_id: str
    skill_name: str
    difficulty: str
    question: str
    follow_up: str
    is_gap_skill: bool


class InterviewGenerateRequest(BaseModel):
    """Request parameters to generate a skill-gap-focused mock interview set."""

    target_role_id: str = Field(default="backend_engineer")
    missing_skill_ids: list[str] = Field(default_factory=list)
    matched_skill_ids: list[str] = Field(default_factory=list)
    limit: int = Field(default=5, ge=1, le=10)


class InterviewEvaluateRequest(BaseModel):
    """Submitted answer for rubric + semantic evaluation."""

    question_id: str
    target_role_id: str = Field(default="backend_engineer")
    user_answer: str = Field(min_length=10, max_length=10000)


class InterviewEvaluateResponse(BaseModel):
    """Detailed evaluation feedback for a mock interview response."""

    attempt_id: str
    question_id: str
    skill_id: str
    score: float = Field(ge=0.0, le=100.0)
    concept_coverage_pct: float = Field(ge=0.0, le=100.0)
    semantic_alignment_pct: float = Field(ge=0.0, le=100.0)
    covered_concepts: list[str]
    missed_concepts: list[str]
    feedback: str
    sample_answer: str
    follow_up: str
    created_at: datetime


class SkillPerformanceStat(BaseModel):
    """Aggregated practice performance per skill."""

    skill_id: str
    attempts: int
    average_score: float


class InterviewStatsResponse(BaseModel):
    """Overall mock interview performance summary."""

    total_attempts: int
    average_score: float
    by_skill: list[SkillPerformanceStat]


class BulletTailorRequest(BaseModel):
    """Request to analyze resume text and propose JD-tailored bullet improvements."""

    resume_text: str = Field(min_length=20, max_length=50000)
    target_role_id: str = Field(default="backend_engineer")
    job_description: str | None = None


class BulletSuggestion(BaseModel):
    """Actionable resume bullet rewrite or keyword strengthening suggestion."""

    focus_skill_id: str
    focus_skill_name: str
    category: str
    action_type: str  # "strengthen_existing" | "build_and_add"
    rationale: str
    suggested_bullet: str


class BulletTailorResponse(BaseModel):
    """Tailored resume bullet recommendations and ATS keyword checklist."""

    target_role_id: str
    target_role_title: str
    detected_action_verbs: list[str]
    has_quantified_metrics: bool
    ats_keywords_present: list[str]
    ats_keywords_missing: list[str]
    suggestions: list[BulletSuggestion]
