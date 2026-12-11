"""NetworkX DAG skill relationship engine and topological roadmap builder."""

from functools import lru_cache

import networkx as nx

from app.schemas.analysis import (
    GraphEdge,
    GraphNode,
    ResourceLink,
    RoadmapStep,
    SkillGraphPayload,
)
from app.services.taxonomy import SkillSpec, get_skill_taxonomy


class SkillGraphEngine:
    """Manages prerequisite DAG validation, subgraph extraction, and roadmap ordering."""

    def __init__(self, taxonomy: dict[str, SkillSpec]) -> None:
        self.taxonomy = taxonomy
        self.graph = nx.DiGraph()

        for skill_id, spec in taxonomy.items():
            self.graph.add_node(skill_id, spec=spec)

        for skill_id, spec in taxonomy.items():
            for prereq_id in spec.prerequisites:
                if prereq_id in taxonomy:
                    # Directed edge: prerequisite -> dependent skill
                    self.graph.add_edge(prereq_id, skill_id)

        if not nx.is_directed_acyclic_graph(self.graph):
            raise ValueError("Skill taxonomy prerequisite graph contains a cycle.")

        self._node_levels = self._compute_dag_levels()

    def _compute_dag_levels(self) -> dict[str, int]:
        """Compute longest-path depth from root skills for clean DAG layout."""
        levels: dict[str, int] = {}
        for node in nx.topological_sort(self.graph):
            preds = list(self.graph.predecessors(node))
            levels[node] = 0 if not preds else max(levels[p] for p in preds) + 1
        return levels

    def build_roadmap_and_subgraph(
        self,
        candidate_skill_ids: set[str],
        required_weights: dict[str, float],
    ) -> tuple[list[RoadmapStep], SkillGraphPayload]:
        """Build a topologically ordered learning roadmap and relevant DAG subgraph."""
        target_ids = {sid for sid in required_weights if sid in self.taxonomy}

        # Collect transitive prerequisite gaps needed to unlock target skills
        missing_targets = target_ids - candidate_skill_ids
        prerequisite_gaps: set[str] = set()
        for target in missing_targets:
            for ancestor in nx.ancestors(self.graph, target):
                if ancestor not in candidate_skill_ids:
                    prerequisite_gaps.add(ancestor)

        all_gaps = missing_targets | prerequisite_gaps

        # Build induced subgraph of candidate skills, target skills, and prerequisite gaps
        relevant_nodes = (candidate_skill_ids & set(self.taxonomy)) | target_ids | prerequisite_gaps
        # Include direct neighbors of target skills that are already in taxonomy for context
        subgraph = self.graph.subgraph(relevant_nodes).copy()

        # Priority-weighted topological ordering of missing skills
        gap_subgraph = self.graph.subgraph(all_gaps).copy()
        difficulty_rank = {"beginner": 0, "intermediate": 1, "advanced": 2}

        def sort_key(skill_id: str) -> tuple[int, float, int, str]:
            spec = self.taxonomy[skill_id]
            is_foundational = 0 if skill_id in prerequisite_gaps - missing_targets else 1
            role_weight = required_weights.get(skill_id, 0.3)
            return (
                is_foundational,
                -role_weight,
                difficulty_rank.get(spec.difficulty, 1),
                spec.name.lower(),
            )

        ordered_gap_ids = list(nx.lexicographical_topological_sort(gap_subgraph, key=sort_key))

        roadmap: list[RoadmapStep] = []
        for idx, skill_id in enumerate(ordered_gap_ids, start=1):
            spec = self.taxonomy[skill_id]
            weight = required_weights.get(skill_id, 0.0)
            if skill_id in prerequisite_gaps and skill_id not in missing_targets:
                priority = "foundational"
            elif weight >= 0.85:
                priority = "critical"
            else:
                priority = "high"

            unlocks = [
                self.taxonomy[succ].name
                for succ in sorted(self.graph.successors(skill_id))
                if succ in target_ids or succ in all_gaps
            ]

            roadmap.append(
                RoadmapStep(
                    order=idx,
                    skill_id=spec.id,
                    skill_name=spec.name,
                    category=spec.category,
                    difficulty=spec.difficulty,
                    estimated_hours=spec.estimated_hours,
                    priority=priority,
                    prerequisites=[self.taxonomy[p].name for p in spec.prerequisites if p in self.taxonomy],
                    unlocks=unlocks,
                    resources=[ResourceLink(**res) for res in spec.resources],
                )
            )

        nodes: list[GraphNode] = []
        for skill_id in sorted(subgraph.nodes(), key=lambda s: (self._node_levels[s], s)):
            spec = self.taxonomy[skill_id]
            if skill_id in candidate_skill_ids:
                status = "mastered"
            elif skill_id in missing_targets:
                status = "target_gap"
            elif skill_id in prerequisite_gaps:
                status = "prerequisite_gap"
            else:
                status = "related"

            nodes.append(
                GraphNode(
                    id=spec.id,
                    label=spec.name,
                    category=spec.category,
                    status=status,
                    difficulty=spec.difficulty,
                    estimated_hours=spec.estimated_hours,
                    weight=round(required_weights.get(skill_id, 0.0), 2),
                    level=self._node_levels[skill_id],
                )
            )

        edges = [
            GraphEdge(id=f"{u}->{v}", source=u, target=v)
            for u, v in sorted(subgraph.edges())
        ]

        payload = SkillGraphPayload(
            nodes=nodes,
            edges=edges,
            is_acyclic=nx.is_directed_acyclic_graph(subgraph),
        )
        return roadmap, payload


@lru_cache
def get_graph_engine() -> SkillGraphEngine:
    """Return cached singleton SkillGraphEngine."""
    return SkillGraphEngine(get_skill_taxonomy())
