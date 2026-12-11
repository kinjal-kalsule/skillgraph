import { useMemo, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  type Edge,
  type Node,
} from "reactflow";
import "reactflow/dist/style.css";
import { Info } from "lucide-react";
import type { GraphNodeData, SkillGraphPayload } from "../types/skillgraph";

interface SkillGraphViewProps {
  graph: SkillGraphPayload;
}

const STATUS_STYLES: Record<string, { background: string; border: string; color: string; shadow: string }> = {
  mastered: {
    background: "linear-gradient(135deg, #064e3b, #065f46)",
    border: "2px solid #10b981",
    color: "#ecfdf5",
    shadow: "0 0 18px rgba(16, 185, 129, 0.2)",
  },
  target_gap: {
    background: "linear-gradient(135deg, #7f1d1d, #9f1239)",
    border: "2px solid #f43f5e",
    color: "#fff1f2",
    shadow: "0 0 18px rgba(244, 63, 94, 0.22)",
  },
  prerequisite_gap: {
    background: "linear-gradient(135deg, #78350f, #92400e)",
    border: "2px solid #f59e0b",
    color: "#fffbeb",
    shadow: "0 0 18px rgba(245, 158, 11, 0.2)",
  },
  related: {
    background: "#1e293b",
    border: "2px solid #64748b",
    color: "#e2e8f0",
    shadow: "none",
  },
};

export function SkillGraphView({ graph }: SkillGraphViewProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const nodeMap = useMemo(() => {
    const map = new Map<string, GraphNodeData>();
    for (const n of graph.nodes) map.set(n.id, n);
    return map;
  }, [graph.nodes]);

  const { nodes, edges } = useMemo(() => {
    const levelBuckets = new Map<number, GraphNodeData[]>();
    for (const item of graph.nodes) {
      const bucket = levelBuckets.get(item.level) ?? [];
      bucket.push(item);
      levelBuckets.set(item.level, bucket);
    }

    const flowNodes: Node[] = [];
    for (const [level, items] of Array.from(levelBuckets.entries()).sort((a, b) => a[0] - b[0])) {
      items.forEach((item, index) => {
        const style = STATUS_STYLES[item.status] ?? STATUS_STYLES.related;
        const isSelected = item.id === selectedNodeId;
        flowNodes.push({
          id: item.id,
          position: { x: level * 255, y: index * 96 },
          data: {
            label: `${item.label} · ${item.estimated_hours}h`,
          },
          style: {
            background: style.background,
            border: isSelected ? "2px solid #a5b4fc" : style.border,
            color: style.color,
            boxShadow: isSelected ? "0 0 0 3px rgba(129, 140, 248, 0.45)" : style.shadow,
            borderRadius: 12,
            padding: "10px 14px",
            fontSize: 12,
            fontWeight: 600,
            width: 205,
            textAlign: "center",
            cursor: "pointer",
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
      style: { stroke: "#64748b", strokeWidth: 1.8 },
    }));

    return { nodes: flowNodes, edges: flowEdges };
  }, [graph, selectedNodeId]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;

  return (
    <section className="sg-card">
      <div className="sg-card-header">
        <div>
          <h2>Interactive Skill Prerequisite DAG</h2>
          <p className="sg-muted">
            Click any skill node to inspect difficulty, role weight, and estimated learning hours ({graph.is_acyclic ? "Verified Acyclic DAG" : "Cycle Detected"}).
          </p>
        </div>
        <div className="sg-legend">
          <span className="sg-legend-item"><i className="dot dot-green" /> Mastered</span>
          <span className="sg-legend-item"><i className="dot dot-amber" /> Prerequisite Gap</span>
          <span className="sg-legend-item"><i className="dot dot-red" /> Target Gap</span>
        </div>
      </div>

      <div className="sg-graph-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          onNodeClick={(_, node) => setSelectedNodeId(node.id)}
          attributionPosition="bottom-right"
        >
          <Background color="#334155" gap={20} />
          <Controls />
          <MiniMap nodeStrokeWidth={3} zoomable pannable />
        </ReactFlow>
      </div>

      {selectedNode && (
        <div className="sg-node-inspector">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Info size={16} className="sg-text-indigo" />
            <strong>{selectedNode.label}</strong>
            <span className="sg-pill">{selectedNode.category.replace(/_/g, " ")}</span>
          </div>
          <div className="sg-node-inspector-meta">
            <span>Status: <strong>{selectedNode.status.replace(/_/g, " ")}</strong></span>
            <span>Difficulty: <strong>{selectedNode.difficulty}</strong></span>
            <span>Est. Effort: <strong>{selectedNode.estimated_hours}h</strong></span>
            <span>Role Weight: <strong>{selectedNode.weight}</strong></span>
          </div>
        </div>
      )}
    </section>
  );
}
