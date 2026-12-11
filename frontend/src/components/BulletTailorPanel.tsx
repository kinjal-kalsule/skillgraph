import { useState } from "react";
import { Check, Copy, FileEdit, Loader2, Sparkles } from "lucide-react";
import { tailorBullets } from "../api/client";
import type { AnalysisResponse, BulletTailorResponse } from "../types/skillgraph";

interface BulletTailorPanelProps {
  analysis: AnalysisResponse;
  resumeSourceText: string;
}

export function BulletTailorPanel({ analysis, resumeSourceText }: BulletTailorPanelProps) {
  const [inputText, setInputText] = useState(
    resumeSourceText ||
      `Skills: ${analysis.extracted_skills.map((s) => s.name).join(", ")}. Built projects targeting ${analysis.target_role_title}.`
  );
  const [result, setResult] = useState<BulletTailorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const handleTailor = async () => {
    setLoading(true);
    try {
      const res = await tailorBullets({
        resume_text: inputText,
        target_role_id: analysis.target_role_id,
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string, idx: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 1600);
  };

  return (
    <section className="sg-card">
      <div className="sg-card-header">
        <div>
          <h2>
            <FileEdit size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Resume Bullet Tailoring & ATS Audit
          </h2>
          <p className="sg-muted">
            Audit action verbs, quantified metrics, and missing ATS keywords for {analysis.target_role_title}.
          </p>
        </div>

        <button
          type="button"
          className="sg-btn sg-btn-primary"
          disabled={loading || inputText.trim().length < 20}
          onClick={handleTailor}
        >
          {loading ? <Loader2 size={15} className="sg-spin" /> : <Sparkles size={15} />}
          Analyze & Suggest Bullets
        </button>
      </div>

      <div className="sg-field" style={{ marginBottom: 14 }}>
        <label htmlFor="tailor-input">Resume / Project Bullets to Audit</label>
        <textarea
          id="tailor-input"
          rows={4}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
        />
      </div>

      {result && (
        <div className="sg-tailor-results">
          <div className="sg-ats-summary">
            <span className={`sg-chip ${result.has_quantified_metrics ? "sg-chip-matched" : "sg-chip-missing"}`}>
              {result.has_quantified_metrics ? "✓ Quantified Metrics Detected" : "⚠ Add Quantified Metrics (%, ms, users)"}
            </span>
            <span className="sg-chip sg-chip-neutral">
              Action Verbs: {result.detected_action_verbs.length > 0 ? result.detected_action_verbs.join(", ") : "None detected"}
            </span>
          </div>

          <div className="sg-ats-grid">
            <div>
              <h3 className="sg-ats-heading">ATS Keywords Present ({result.ats_keywords_present.length})</h3>
              <div className="sg-chips">
                {result.ats_keywords_present.map((kw) => (
                  <span key={kw} className="sg-chip sg-chip-matched">{kw}</span>
                ))}
              </div>
            </div>
            <div>
              <h3 className="sg-ats-heading">Missing ATS Keywords ({result.ats_keywords_missing.length})</h3>
              <div className="sg-chips">
                {result.ats_keywords_missing.map((kw) => (
                  <span key={kw} className="sg-chip sg-chip-missing">{kw}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="sg-roadmap-list" style={{ marginTop: 16 }}>
            {result.suggestions.map((item, idx) => (
              <div key={`${item.focus_skill_id}-${idx}`} className="sg-roadmap-card">
                <div className="sg-roadmap-head">
                  <div className="sg-roadmap-title">
                    <span className="sg-step-num">{item.focus_skill_name}</span>
                    <span className={`sg-priority ${item.action_type === "strengthen_existing" ? "sg-priority-foundational" : "sg-priority-high"}`}>
                      {item.action_type === "strengthen_existing" ? "Strengthen Existing" : "Build & Add"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="sg-btn sg-btn-secondary"
                    onClick={() => handleCopy(item.suggested_bullet, idx)}
                  >
                    {copiedIndex === idx ? <Check size={14} /> : <Copy size={14} />}
                    {copiedIndex === idx ? "Copied" : "Copy Bullet"}
                  </button>
                </div>
                <p className="sg-muted" style={{ marginTop: 8 }}>{item.rationale}</p>
                <p className="sg-bullet-preview">• {item.suggested_bullet}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
