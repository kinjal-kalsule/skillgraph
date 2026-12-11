import { ExternalLink, Network, Sparkles } from "lucide-react";

interface HeaderProps {
  apiOnline: boolean;
}

export function Header({ apiOnline }: HeaderProps) {
  return (
    <header className="sg-header">
      <div className="sg-brand">
        <div className="sg-logo">
          <Network size={22} />
        </div>
        <div>
          <div className="sg-brand-title-row">
            <h1>SkillGraph</h1>
            <span className="sg-version-tag">v2.0</span>
          </div>
          <p>AI Career Intelligence, DAG Skill Mapping & Placement Readiness</p>
        </div>
      </div>

      <div className="sg-header-right">
        <span className={`sg-status-pill ${apiOnline ? "sg-status-online" : "sg-status-offline"}`}>
          <span className="sg-status-dot" />
          {apiOnline ? "Engine Online" : "API Offline"}
        </span>
        <div className="sg-badge">
          <Sparkles size={14} />
          <span>NLP + Semantic + DAG</span>
        </div>
        <a
          className="sg-btn sg-btn-ghost"
          href="http://127.0.0.1:8000/docs"
          target="_blank"
          rel="noreferrer"
        >
          API Docs <ExternalLink size={13} />
        </a>
      </div>
    </header>
  );
}
