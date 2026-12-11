"""Generate downloadable PDF Readiness & Learning Roadmap reports with PyMuPDF."""

import textwrap

import fitz  # PyMuPDF

from app.schemas.analysis import AnalysisResponse


def render_analysis_pdf(analysis: AnalysisResponse) -> bytes:
    """Render a structured, multi-page PDF report from an AnalysisResponse."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)  # A4 portrait
    y = 48.0
    left = 44.0
    max_width_chars = 88

    def ensure_space(needed: float = 28.0) -> None:
        nonlocal page, y
        if y + needed > 795:
            page = doc.new_page(width=595, height=842)
            y = 48.0

    def draw_heading(text: str, size: float = 14.0) -> None:
        nonlocal y
        ensure_space(30)
        page.insert_text((left, y), text, fontsize=size, fontname="helv", color=(0.15, 0.22, 0.45))
        y += size + 8

    def draw_lines(text: str, size: float = 10.5, indent: float = 0.0, color=(0.12, 0.14, 0.18)) -> None:
        nonlocal y
        for raw_line in text.splitlines():
            wrapped = textwrap.wrap(raw_line, width=max_width_chars) or [""]
            for line in wrapped:
                ensure_space(16)
                page.insert_text((left + indent, y), line, fontsize=size, fontname="helv", color=color)
                y += size + 4

    # Header
    draw_heading("SkillGraph - Career Intelligence & Skill Gap Report", size=17)
    draw_lines(
        f"Profile: {analysis.candidate_label}   |   Target Role: {analysis.target_role_title}",
        size=10.5,
        color=(0.3, 0.35, 0.45),
    )
    y += 8

    # Readiness Breakdown
    draw_heading("1. Placement Readiness Score Breakdown", size=13)
    s = analysis.scores
    draw_lines(
        f"Overall Readiness Score: {s.readiness_score}%\n"
        f"- Weighted Skill Coverage (55%): {s.weighted_skill_coverage}%\n"
        f"- Semantic Similarity (30%, {s.embedding_backend}): {s.semantic_similarity}%\n"
        f"- TF-IDF Keyword Overlap (15%): {s.tfidf_overlap}%"
    )
    y += 6

    # Skills
    draw_heading("2. Skill Coverage Summary", size=13)
    extracted_names = ", ".join(sk.name for sk in analysis.extracted_skills) or "None detected"
    missing_names = ", ".join(sid.replace("_", " ") for sid in analysis.missing_skill_ids) or "None"
    draw_lines(f"Extracted Skills ({len(analysis.extracted_skills)}): {extracted_names}")
    y += 4
    draw_lines(f"Missing Target Skills ({len(analysis.missing_skill_ids)}): {missing_names}")
    y += 6

    # Top Career Matches
    draw_heading("3. Top Recommended Career Roles", size=13)
    for idx, role in enumerate(analysis.role_recommendations[:4], start=1):
        draw_lines(
            f"{idx}. {role.title} - Fit: {role.fit_score}% (Coverage: {role.weighted_coverage}%, Matched: {len(role.matched_skills)})"
        )
    y += 6

    # Topological Roadmap
    draw_heading(
        f"4. Topological Learning Roadmap ({analysis.total_learning_hours} hrs estimated)",
        size=13,
    )
    if not analysis.roadmap:
        draw_lines("All target skills matched! Focus on mock interviews and portfolio projects.")
    else:
        for step in analysis.roadmap:
            prereq_note = f" | Prereqs: {', '.join(step.prerequisites)}" if step.prerequisites else ""
            draw_lines(
                f"Step {step.order}: {step.skill_name} [{step.priority}, {step.difficulty}, {step.estimated_hours}h]{prereq_note}",
                indent=4,
            )

    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes
