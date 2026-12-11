"""REST API endpoints for SkillGraph."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.analysis import (
    AnalysisHistoryItem,
    AnalysisResponse,
    AnalyzeTextRequest,
    RoleSummary,
    SimulateRequest,
    SimulateResponse,
)
from app.schemas.phase2 import (
    BulletTailorRequest,
    BulletTailorResponse,
    InterviewEvaluateRequest,
    InterviewEvaluateResponse,
    InterviewGenerateRequest,
    InterviewQuestion,
    InterviewStatsResponse,
)
from app.services.analyzer import (
    list_analysis_history,
    run_analysis,
    simulate_skill_addition,
)
from app.services.interview import (
    evaluate_interview_answer,
    generate_mock_interview,
    get_interview_stats,
)
from app.services.parser import UnsupportedResumeFormatError, extract_text_from_bytes
from app.services.report import render_analysis_pdf
from app.services.tailor import tailor_resume_bullets
from app.services.taxonomy import get_roles_catalog, get_skill_taxonomy


router = APIRouter(prefix="/api/v1", tags=["skillgraph"])


@router.get("/roles", response_model=list[RoleSummary])
def get_roles() -> list[RoleSummary]:
    """Return available industry target roles and their weighted skill profiles."""
    catalog = get_roles_catalog()
    return [
        RoleSummary(
            id=role.id,
            title=role.title,
            description=role.description,
            required_skills=role.required_skills,
            sample_jd=role.sample_jd,
        )
        for role in catalog.values()
    ]


@router.get("/taxonomy")
def get_taxonomy() -> list[dict]:
    """Return canonical skill taxonomy items."""
    taxonomy = get_skill_taxonomy()
    return [
        {
            "id": spec.id,
            "name": spec.name,
            "category": spec.category,
            "prerequisites": list(spec.prerequisites),
            "estimated_hours": spec.estimated_hours,
            "difficulty": spec.difficulty,
        }
        for spec in taxonomy.values()
    ]


@router.post("/analyze/text", response_model=AnalysisResponse)
def analyze_resume_text(
    payload: AnalyzeTextRequest,
    db: Session = Depends(get_db),
) -> AnalysisResponse:
    """Analyze plain-text resume content against a target role or custom JD."""
    return run_analysis(
        db=db,
        resume_text=payload.resume_text,
        target_role_id=payload.target_role_id,
        job_description=payload.job_description,
        candidate_label=payload.candidate_label,
    )


@router.post("/analyze/upload", response_model=AnalysisResponse)
async def analyze_resume_file(
    file: UploadFile = File(...),
    target_role_id: str = Form("backend_engineer"),
    job_description: str | None = Form(None),
    candidate_label: str = Form("Student Profile"),
    db: Session = Depends(get_db),
) -> AnalysisResponse:
    """Extract text from an uploaded PDF/DOCX/TXT resume and analyze skill gaps."""
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size exceeds 5 MB limit.",
        )

    try:
        resume_text = extract_text_from_bytes(file.filename or "resume.txt", content)
    except UnsupportedResumeFormatError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if len(resume_text.strip()) < 20:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not extract sufficient text from the uploaded resume.",
        )

    return run_analysis(
        db=db,
        resume_text=resume_text,
        target_role_id=target_role_id,
        job_description=job_description,
        candidate_label=candidate_label,
    )


@router.post("/simulate", response_model=SimulateResponse)
def simulate_skills(payload: SimulateRequest) -> SimulateResponse:
    """Simulate readiness score improvements when adding hypothetical skills."""
    return simulate_skill_addition(payload)


@router.get("/history", response_model=list[AnalysisHistoryItem])
def get_history(limit: int = 15, db: Session = Depends(get_db)) -> list[AnalysisHistoryItem]:
    """Retrieve recent saved resume analysis summaries."""
    safe_limit = max(1, min(limit, 50))
    return list_analysis_history(db=db, limit=safe_limit)


@router.post("/interview/generate", response_model=list[InterviewQuestion])
def create_mock_interview(payload: InterviewGenerateRequest) -> list[InterviewQuestion]:
    """Generate targeted technical interview questions prioritizing skill gaps."""
    return generate_mock_interview(payload)


@router.post("/interview/evaluate", response_model=InterviewEvaluateResponse)
def score_mock_interview(
    payload: InterviewEvaluateRequest,
    db: Session = Depends(get_db),
) -> InterviewEvaluateResponse:
    """Evaluate a mock interview response against rubric concepts and semantic alignment."""
    return evaluate_interview_answer(db=db, payload=payload)


@router.get("/interview/stats", response_model=InterviewStatsResponse)
def read_interview_stats(db: Session = Depends(get_db)) -> InterviewStatsResponse:
    """Return aggregated mock interview practice metrics."""
    return get_interview_stats(db=db)


@router.post("/tailor", response_model=BulletTailorResponse)
def tailor_bullets(payload: BulletTailorRequest) -> BulletTailorResponse:
    """Generate ATS keyword gaps and tailored resume bullet suggestions."""
    return tailor_resume_bullets(payload)


@router.post("/report/pdf")
def export_pdf_report(analysis: AnalysisResponse) -> Response:
    """Render and download a formatted PDF readiness and roadmap report."""
    pdf_bytes = render_analysis_pdf(analysis)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="skillgraph-readiness-report.pdf"'},
    )
