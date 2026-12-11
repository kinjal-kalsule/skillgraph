"""Tests for NLP skill extraction and alias canonicalization."""

from app.services.extractor import get_skill_extractor


def test_extracts_aliases_and_avoids_subword_false_positives() -> None:
    extractor = get_skill_extractor()
    sample = (
        "Built a full-stack web app with ReactJS, HTML5, CSS3, and Node.js/Express. "
        "Stored data in Postgres and containerized with Docker Compose."
    )
    extracted = extractor.extract(sample)
    ids = {skill.id for skill in extracted}

    assert {"react", "html_css", "nodejs", "postgresql", "docker"}.issubset(ids)
    # 'ml' alias inside 'html5' must NOT falsely trigger scikit_learn
    assert "scikit_learn" not in ids


def test_handles_empty_input() -> None:
    extractor = get_skill_extractor()
    assert extractor.extract("   ") == []
