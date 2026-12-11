"""Database models for persisted SkillGraph analysis runs."""

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import DateTime, Float, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class AnalysisRecord(Base):
    """Stores a completed resume-to-JD/role skill gap analysis."""

    __tablename__ = "analysis_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    candidate_label: Mapped[str] = mapped_column(String(120), default="Student Profile")
    target_role_id: Mapped[str] = mapped_column(String(80), index=True)
    target_role_title: Mapped[str] = mapped_column(String(160))
    readiness_score: Mapped[float] = mapped_column(Float)
    semantic_similarity: Mapped[float] = mapped_column(Float)
    skill_coverage_score: Mapped[float] = mapped_column(Float)
    matched_count: Mapped[int] = mapped_column(Integer)
    missing_count: Mapped[int] = mapped_column(Integer)
    extracted_skills: Mapped[list[str]] = mapped_column(JSON, default=list)
    missing_skills: Mapped[list[str]] = mapped_column(JSON, default=list)
    resume_excerpt: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )


class InterviewAttempt(Base):
    """Stores a student's mock interview practice attempt and rubric score."""

    __tablename__ = "interview_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    question_id: Mapped[str] = mapped_column(String(80), index=True)
    skill_id: Mapped[str] = mapped_column(String(80), index=True)
    target_role_id: Mapped[str] = mapped_column(String(80), index=True)
    user_answer: Mapped[str] = mapped_column(Text)
    score: Mapped[float] = mapped_column(Float)
    covered_concepts: Mapped[list[str]] = mapped_column(JSON, default=list)
    missed_concepts: Mapped[list[str]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
