"""Shared loader for the canonical skill taxonomy and industry role catalog."""

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any


DATA_DIR = Path(__file__).resolve().parent.parent / "data"


@dataclass(frozen=True)
class SkillSpec:
    """Canonical representation of a technical skill in the taxonomy."""

    id: str
    name: str
    category: str
    aliases: tuple[str, ...]
    prerequisites: tuple[str, ...]
    estimated_hours: int
    difficulty: str
    resources: tuple[dict[str, str], ...]


@dataclass(frozen=True)
class RoleSpec:
    """Industry role definition with weighted skill requirements."""

    id: str
    title: str
    description: str
    required_skills: dict[str, float]
    sample_jd: str


def _load_json(filename: str) -> list[dict[str, Any]]:
    path = DATA_DIR / filename
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


@lru_cache
def get_skill_taxonomy() -> dict[str, SkillSpec]:
    """Return mapping of canonical skill_id -> SkillSpec."""
    raw_items = _load_json("skill_taxonomy.json")
    taxonomy: dict[str, SkillSpec] = {}
    for item in raw_items:
        taxonomy[item["id"]] = SkillSpec(
            id=item["id"],
            name=item["name"],
            category=item["category"],
            aliases=tuple(item.get("aliases", [])),
            prerequisites=tuple(item.get("prerequisites", [])),
            estimated_hours=int(item.get("estimated_hours", 15)),
            difficulty=item.get("difficulty", "intermediate"),
            resources=tuple(item.get("resources", [])),
        )
    return taxonomy


@lru_cache
def get_roles_catalog() -> dict[str, RoleSpec]:
    """Return mapping of role_id -> RoleSpec."""
    raw_roles = _load_json("roles_catalog.json")
    catalog: dict[str, RoleSpec] = {}
    for item in raw_roles:
        catalog[item["id"]] = RoleSpec(
            id=item["id"],
            title=item["title"],
            description=item["description"],
            required_skills={k: float(v) for k, v in item["required_skills"].items()},
            sample_jd=item["sample_jd"],
        )
    return catalog
