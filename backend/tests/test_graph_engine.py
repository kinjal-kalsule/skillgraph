"""Tests for DAG prerequisite validation and topological roadmap generation."""

from app.services.graph_engine import get_graph_engine


def test_skill_taxonomy_is_valid_dag() -> None:
    engine = get_graph_engine()
    assert engine.graph.number_of_nodes() >= 30
    _, payload = engine.build_roadmap_and_subgraph(set(), {"fastapi": 1.0})
    assert payload.is_acyclic is True


def test_roadmap_orders_prerequisites_before_dependents() -> None:
    engine = get_graph_engine()
    # Candidate knows Git, wants FastAPI (requires Python + REST API) and Kubernetes (requires Docker + Linux)
    roadmap, payload = engine.build_roadmap_and_subgraph(
        candidate_skill_ids={"git"},
        required_weights={"fastapi": 1.0, "kubernetes": 0.9},
    )
    order = {step.skill_id: step.order for step in roadmap}

    assert order["python"] < order["fastapi"]
    assert order["rest_api"] < order["fastapi"]
    assert order["linux"] < order["kubernetes"]
    assert order["docker"] < order["kubernetes"]

    node_statuses = {node.id: node.status for node in payload.nodes}
    assert node_statuses["git"] == "mastered"
    assert node_statuses["fastapi"] == "target_gap"
    assert node_statuses["python"] == "prerequisite_gap"
