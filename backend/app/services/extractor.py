"""NLP skill extractor using spaCy PhraseMatcher and boundary-aware canonicalization."""

import re
from collections import defaultdict
from functools import lru_cache

import spacy
from spacy.matcher import PhraseMatcher

from app.schemas.analysis import ExtractedSkill
from app.services.taxonomy import SkillSpec, get_skill_taxonomy


class SkillExtractor:
    """Extracts and canonicalizes technical skills from unstructured text."""

    def __init__(self, taxonomy: dict[str, SkillSpec]) -> None:
        self.taxonomy = taxonomy
        self.nlp = spacy.blank("en")
        self.matcher = PhraseMatcher(self.nlp.vocab, attr="LOWER")
        self._alias_patterns: list[tuple[str, str, re.Pattern[str]]] = []

        for skill_id, spec in taxonomy.items():
            terms = list(dict.fromkeys([spec.name.lower(), *spec.aliases]))
            patterns = [self.nlp.make_doc(term) for term in terms if term]
            if patterns:
                self.matcher.add(skill_id, patterns)

            for term in terms:
                if not term:
                    continue
                escaped = re.escape(term)
                regex = re.compile(
                    rf"(?<![a-z0-9_+#.]){escaped}(?![a-z0-9_+#.])",
                    re.IGNORECASE,
                )
                self._alias_patterns.append((skill_id, term, regex))

    def extract(self, text: str) -> list[ExtractedSkill]:
        """Return canonicalized skills sorted by confidence and name."""
        if not text or not text.strip():
            return []

        matched_aliases: dict[str, set[str]] = defaultdict(set)
        doc = self.nlp(text)

        for match_id, start, end in self.matcher(doc):
            skill_id = self.nlp.vocab.strings[match_id]
            matched_aliases[skill_id].add(doc[start:end].text.strip())

        # Secondary boundary-aware scan handles slash/comma-joined tokens like "Python/FastAPI"
        for skill_id, _, pattern in self._alias_patterns:
            for found in pattern.finditer(text):
                matched_aliases[skill_id].add(found.group(0).strip())

        results: list[ExtractedSkill] = []
        for skill_id, aliases in matched_aliases.items():
            spec = self.taxonomy[skill_id]
            # More distinct alias/context hits raise confidence up to 0.99
            confidence = min(0.99, round(0.78 + 0.07 * len(aliases), 2))
            results.append(
                ExtractedSkill(
                    id=spec.id,
                    name=spec.name,
                    category=spec.category,
                    confidence=confidence,
                    matched_aliases=sorted(aliases, key=str.lower),
                )
            )

        results.sort(key=lambda item: (-item.confidence, item.name.lower()))
        return results


@lru_cache
def get_skill_extractor() -> SkillExtractor:
    """Return cached singleton SkillExtractor instance."""
    return SkillExtractor(get_skill_taxonomy())
