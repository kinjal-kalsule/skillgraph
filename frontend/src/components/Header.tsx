import { Network, Sparkles } from "lucide-react";

export function Header() {
  return (
    <header className="sg-header">
      <div className="sg-brand">
        <div className="sg-logo">
          <Network size={22} />
        </div>
        <div>
          <h1>SkillGraph</h1>
          <p>AI Career Intelligence, DAG Skill Mapping & Placement Readiness</p>
        </div>
      </div>
      <div className="sg-badge">
        <Sparkles size={14} />
        <span>NLP + Semantic Matching + Topological Roadmaps</span>
      </div>
    </header>
  );
}
