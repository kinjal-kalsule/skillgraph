import { useState } from "react";
import { Award, CheckCircle2, Cpu, Download, Loader2, TrendingUp, XCircle } from "lucide-react";
import { downloadPdfReport } from "../api/client";
import type { AnalysisResponse } from "../types/skillgraph";

interface ReadinessOverviewProps {
  analysis: AnalysisResponse;
}

export function ReadinessOverview({ analysis }: ReadinessOverviewProps) {
  const { scores, extracted_skills, matched_skill_ids, missing_skill_ids, role_recommendations } = analysis;
  const [downloading, setDownloading] = useState(false);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadPdfReport(analysis);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="sg-grid-2">
      <div className="sg-card">
        <div className="sg-card-header">
          <div>
            <h2>Placement Readiness Score</h2>
            <p className="sg-muted">Target: {analysis.target_role_title}</p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="sg-pill sg-pill-info">
              <Cpu size={13} /> {scores.embedding_backend}
            </span>
            <button
              type="button"
              className="sg-btn sg-btn-secondary"
              onClick={handleDownloadPdf}
              disabled={downloading}
            >
              {downloading ? <Loader2 size={14} className="sg-spin" /> : <Download size={14} />}
              PDF Report
            </button>
          </div>
        </div>

        <div className="sg-score-hero">
          <div className="sg-score-ring">
            <span className="sg-score-value">{Math.round(scores.readiness_score)}%</span>
            <span className="sg-score-label">Readiness</span>
          </div>

          <div className="sg-metrics-list">
            <div className="sg-metric-row">
              <span>Weighted Skill Coverage (55%)</span>
              <strong>{scores.weighted_skill_coverage}%</strong>
            </div>
            <div className="sg-progress-track">
              <div className="sg-progress-fill" style={{ width: `${scores.weighted_skill_coverage}%` }} />
            </div>

            <div className="sg-metric-row">
              <span>Semantic Similarity (30%)</span>
              <strong>{scores.semantic_similarity}%</strong>
            </div>
            <div className="sg-progress-track">
              <div className="sg-progress-fill sg-fill-purple" style={{ width: `${scores.semantic_similarity}%` }} />
            </div>

            <div className="sg-metric-row">
              <span>TF-IDF Keyword Overlap (15%)</span>
              <strong>{scores.tfidf_overlap}%</strong>
            </div>
            <div className="sg-progress-track">
              <div className="sg-progress-fill sg-fill-amber" style={{ width: `${scores.tfidf_overlap}%` }} />
            </div>
          </div>
        </div>

        <div className="sg-skill-chips-section">
          <h3>
            <CheckCircle2 size={15} className="sg-text-green" /> Extracted Resume Skills ({extracted_skills.length})
          </h3>
          <div className="sg-chips">
            {extracted_skills.map((skill) => {
              const isMatched = matched_skill_ids.includes(skill.id);
              return (
                <span
                  key={skill.id}
                  className={`sg-chip ${isMatched ? "sg-chip-matched" : "sg-chip-neutral"}`}
                  title={`Confidence: ${Math.round(skill.confidence * 100)}%`}
                >
                  {skill.name}
                </span>
              );
            })}
          </div>

          <h3 style={{ marginTop: 14 }}>
            <XCircle size={15} className="sg-text-red" /> Missing Target Skills ({missing_skill_ids.length})
          </h3>
          <div className="sg-chips">
            {missing_skill_ids.length === 0 ? (
              <span className="sg-muted">All required role skills matched!</span>
            ) : (
              missing_skill_ids.map((id) => (
                <span key={id} className="sg-chip sg-chip-missing">
                  {id.replace(/_/g, " ")}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="sg-card">
        <div className="sg-card-header">
          <div>
            <h2>
              <Award size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />
              Career Path Fit Ranking
            </h2>
            <p className="sg-muted">Ranked across 6 CSE industry roles using weighted skill coverage & semantic similarity.</p>
          </div>
        </div>

        <div className="sg-role-list">
          {role_recommendations.map((role, idx) => (
            <div
              key={role.role_id}
              className={`sg-role-item ${role.role_id === analysis.target_role_id ? "sg-role-active" : ""}`}
            >
              <div className="sg-role-top">
                <span className="sg-role-rank">#{idx + 1}</span>
                <strong>{role.title}</strong>
                <span className="sg-role-score">
                  <TrendingUp size={13} /> {role.fit_score}%
                </span>
              </div>
              <p className="sg-muted">{role.description}</p>
              <div className="sg-role-meta">
                <span>Matched: {role.matched_skills.length}</span>
                <span>Gaps: {role.missing_skills.length}</span>
                <span>Coverage: {role.weighted_coverage}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
