import { useMemo } from "react";
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  type Edge,
  type Node,
} from "reactflow";
import "reactflow/dist/style.css";
import type { SkillGraphPayload } from "../types/skillgraph";

interface SkillGraphViewProps {
  graph: SkillGraphPayload;
}

const STATUS_STYLES: Record<string, { background: string; border: string; color: string }> = {
  mastered: {
    background: "#064e3b",
    border: "2px solid #10b981",
    color: "#ecfdf5",
  },
  target_gap: {
    background: "#7f1d1d",
    border: "2px solid #f43f5e",
    color: "#fff1f2",
  },
  prerequisite_gap: {
    background: "#78350f",
    border: "2px solid #f59e0b",
    color: "#fffbeb",
  },
  related: {
    background: "#1e293b",
    border: "2px solid #64748b",
    color: "#e2e8f0",
  },
};

export function SkillGraphView({ graph }: SkillGraphViewProps) {
  const { nodes, edges } = useMemo(() => {
    const levelBuckets = new Map<number, typeof graph.nodes>();
    for (const item of graph.nodes) {
      const bucket = levelBuckets.get(item.level) ?? [];
      bucket.push(item);
      levelBuckets.set(item.level, bucket);
    }

    const flowNodes: Node[] = [];
    for (const [level, items] of Array.from(levelBuckets.entries()).sort((a, b) => a[0] - b[0])) {
      items.forEach((item, index) => {
        const style = STATUS_STYLES[item.status] ?? STATUS_STYLES.related;
        flowNodes.push({
          id: item.id,
          position: { x: level * 240, y: index * 92 },
          data: {
            label: `${item.label} (${item.estimated_hours}h)`,
          },
          style: {
            ...style,
            borderRadius: 10,
            padding: "8px 12px",
            fontSize: 12,
            fontWeight: 600,
            width: 190,
            textAlign: "center",
          },
        });
      });
    }

    const flowEdges: Edge[] = graph.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      animated: true,
      markerEnd: { type: MarkerType.ArrowClosed, color: "#94a3b8" },
      style: { stroke: "#94a3b8", strokeWidth: 1.6 },
    }));

    return { nodes: flowNodes, edges: flowEdges };
  }, [graph]);

  return (
    <section className="sg-card">
      <div className="sg-card-header">
        <div>
          <h2>Interactive Skill Prerequisite DAG</h2>
          <p className="sg-muted">
            Directed edges flow from prerequisite foundations to target role skills ({graph.is_acyclic ? "Verified Acyclic DAG" : "Cycle Detected"}).
          </p>
        </div>
        <div className="sg-legend">
          <span className="sg-legend-item"><i className="dot dot-green" /> Mastered</span>
          <span className="sg-legend-item"><i className="dot dot-amber" /> Prerequisite Gap</span>
          <span className="sg-legend-item"><i className="dot dot-red" /> Target Gap</span>
        </div>
      </div>

      <div className="sg-graph-canvas">
        <ReactFlow nodes={nodes} edges={edges} fitView attributionPosition="bottom-right">
          <Background color="#334155" gap={18} />
          <Controls />
          <MiniMap nodeStrokeWidth={3} zoomable pannable />
        </ReactFlow>
      </div>
    </section>
  );
}
