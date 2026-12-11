"""Request and response schemas for SkillGraph endpoints."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ResourceLink(BaseModel):
    """Learning resource reference for a skill."""

    title: str
    url: str


class ExtractedSkill(BaseModel):
    """Canonicalized skill detected in resume or job description text."""

    id: str
    name: str
    category: str
    confidence: float = Field(ge=0.0, le=1.0)
    matched_aliases: list[str] = Field(default_factory=list)


class ScoreBreakdown(BaseModel):
    """Transparent breakdown of the hybrid placement readiness score."""

    readiness_score: float = Field(ge=0.0, le=100.0)
    weighted_skill_coverage: float = Field(ge=0.0, le=100.0)
    semantic_similarity: float = Field(ge=0.0, le=100.0)
    tfidf_overlap: float = Field(ge=0.0, le=100.0)
    embedding_backend: str


class RoleRecommendation(BaseModel):
    """Ranked career role fit recommendation."""

    role_id: str
    title: str
    description: str
    fit_score: float = Field(ge=0.0, le=100.0)
    weighted_coverage: float = Field(ge=0.0, le=100.0)
    semantic_similarity: float = Field(ge=0.0, le=100.0)
    matched_skills: list[str]
    missing_skills: list[str]


class GraphNode(BaseModel):
    """Skill node formatted for interactive DAG visualization."""

    id: str
    label: str
    category: str
    status: Literal["mastered", "target_gap", "prerequisite_gap", "related"]
    difficulty: str
    estimated_hours: int
    weight: float = 0.0
    level: int = 0


class GraphEdge(BaseModel):
    """Directed prerequisite edge from prerequisite -> dependent skill."""

    id: str
    source: str
    target: str


class SkillGraphPayload(BaseModel):
    """Full DAG subgraph relevant to the target role and candidate profile."""

    nodes: list[GraphNode]
    edges: list[GraphEdge]
    is_acyclic: bool


class RoadmapStep(BaseModel):
    """Topologically ordered step in the personalized learning roadmap."""

    order: int
    skill_id: str
    skill_name: str
    category: str
    difficulty: str
    estimated_hours: int
    priority: Literal["critical", "high", "foundational"]
    prerequisites: list[str]
    unlocks: list[str]
    resources: list[ResourceLink]


class AnalyzeTextRequest(BaseModel):
    """JSON request payload for analyzing plain-text resumes."""

    resume_text: str = Field(min_length=20, max_length=50000)
    job_description: str | None = Field(default=None, max_length=20000)
    target_role_id: str = Field(default="backend_engineer")
    candidate_label: str = Field(default="Student Profile", max_length=120)


class AnalysisResponse(BaseModel):
    """Complete SkillGraph analysis response."""

    analysis_id: str
    candidate_label: str
    target_role_id: str
    target_role_title: str
    scores: ScoreBreakdown
    extracted_skills: list[ExtractedSkill]
    jd_required_skills: list[ExtractedSkill]
    matched_skill_ids: list[str]
    missing_skill_ids: list[str]
    roadmap: list[RoadmapStep]
    total_learning_hours: int
    skill_graph: SkillGraphPayload
    role_recommendations: list[RoleRecommendation]
    created_at: datetime


class SimulateRequest(BaseModel):
    """What-If simulator payload: add hypothetical newly learned skills."""

    current_skill_ids: list[str]
    simulated_add_skill_ids: list[str]
    target_role_id: str = Field(default="backend_engineer")
    job_description: str | None = None


class SimulateResponse(BaseModel):
    """Projected readiness improvement when hypothetical skills are mastered."""

    target_role_id: str
    baseline_readiness: float
    projected_readiness: float
    readiness_delta: float
    newly_unlocked_skills: list[str]
    remaining_missing_skills: list[str]
    updated_role_recommendations: list[RoleRecommendation]


class RoleSummary(BaseModel):
    """Public metadata for an available target role."""

    id: str
    title: str
    description: str
    required_skills: dict[str, float]
    sample_jd: str


class AnalysisHistoryItem(BaseModel):
    """Compact summary row for past analyses."""

    id: str
    candidate_label: str
    target_role_id: str
    target_role_title: str
    readiness_score: float
    matched_count: int
    missing_count: int
    created_at: datetime
