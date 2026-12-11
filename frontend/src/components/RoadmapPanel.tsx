import { BookOpen, Clock, ExternalLink, Layers } from "lucide-react";
import type { RoadmapStep } from "../types/skillgraph";

interface RoadmapPanelProps {
  roadmap: RoadmapStep[];
  totalHours: number;
}

export function RoadmapPanel({ roadmap, totalHours }: RoadmapPanelProps) {
  return (
    <section className="sg-card">
      <div className="sg-card-header">
        <div>
          <h2>
            <Layers size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Topological Learning Roadmap
          </h2>
          <p className="sg-muted">
            Ordered via prerequisite DAG sorting so foundational concepts unlock advanced skills cleanly.
          </p>
        </div>
        <span className="sg-pill sg-pill-info">
          <Clock size={14} /> {totalHours} hrs estimated total
        </span>
      </div>

      {roadmap.length === 0 ? (
        <p className="sg-muted">Zero skill gaps detected for this role. You are ready to apply and focus on projects/interviews!</p>
      ) : (
        <div className="sg-roadmap-list">
          {roadmap.map((step) => (
            <article key={step.skill_id} className="sg-roadmap-card">
              <div className="sg-roadmap-head">
                <div className="sg-roadmap-title">
                  <span className="sg-step-num">Step {step.order}</span>
                  <h3>{step.skill_name}</h3>
                </div>
                <div className="sg-roadmap-badges">
                  <span className={`sg-priority sg-priority-${step.priority}`}>{step.priority}</span>
                  <span className="sg-pill">{step.difficulty}</span>
                  <span className="sg-pill">{step.estimated_hours}h</span>
                </div>
              </div>

              <div className="sg-roadmap-meta">
                {step.prerequisites.length > 0 && (
                  <span>
                    <strong>Prerequisites:</strong> {step.prerequisites.join(", ")}
                  </span>
                )}
                {step.unlocks.length > 0 && (
                  <span>
                    <strong>Unlocks:</strong> {step.unlocks.join(", ")}
                  </span>
                )}
              </div>

              {step.resources.length > 0 && (
                <div className="sg-resources">
                  <BookOpen size={14} />
                  {step.resources.map((res) => (
                    <a key={res.url} href={res.url} target="_blank" rel="noreferrer">
                      {res.title} <ExternalLink size={12} />
                    </a>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
