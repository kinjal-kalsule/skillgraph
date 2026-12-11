import { useState } from "react";
import { Loader2, Sliders, TrendingUp } from "lucide-react";
import type { AnalysisResponse, SimulateResponse } from "../types/skillgraph";

interface WhatIfSimulatorProps {
  analysis: AnalysisResponse;
  onSimulate: (selectedGapSkills: string[]) => Promise<SimulateResponse>;
}

export function WhatIfSimulator({ analysis, onSimulate }: WhatIfSimulatorProps) {
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [simResult, setSimResult] = useState<SimulateResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const toggleSkill = (skillId: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  const handleRunSimulation = async () => {
    setLoading(true);
    try {
      const result = await onSimulate(selectedSkills);
      setSimResult(result);
    } finally {
      setLoading(false);
    }
  };

  if (analysis.roadmap.length === 0) {
    return null;
  }

  return (
    <section className="sg-card">
      <div className="sg-card-header">
        <div>
          <h2>
            <Sliders size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />
            What-If Role Fit Simulator
          </h2>
          <p className="sg-muted">
            Toggle missing skills you plan to learn next and project your updated placement readiness score.
          </p>
        </div>
      </div>

      <div className="sg-chips" style={{ marginBottom: 16 }}>
        {analysis.roadmap.map((step) => {
          const active = selectedSkills.includes(step.skill_id);
          return (
            <button
              key={step.skill_id}
              type="button"
              onClick={() => toggleSkill(step.skill_id)}
              className={`sg-chip-btn ${active ? "sg-chip-btn-active" : ""}`}
            >
              {active ? "✓ " : "+ "}
              {step.skill_name}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="sg-btn sg-btn-primary"
        disabled={selectedSkills.length === 0 || loading}
        onClick={handleRunSimulation}
      >
        {loading ? <Loader2 size={15} className="sg-spin" /> : <TrendingUp size={15} />}
        Simulate Projected Readiness
      </button>

      {simResult && (
        <div className="sg-sim-result">
          <div>
            <span className="sg-muted">Baseline</span>
            <strong>{simResult.baseline_readiness}%</strong>
          </div>
          <div>
            <span className="sg-muted">Projected</span>
            <strong className="sg-text-green">{simResult.projected_readiness}%</strong>
          </div>
          <div>
            <span className="sg-muted">Gain</span>
            <strong className="sg-text-green">
              {simResult.readiness_delta >= 0 ? `+${simResult.readiness_delta}%` : `${simResult.readiness_delta}%`}
            </strong>
          </div>
          <div>
            <span className="sg-muted">Remaining Gaps</span>
            <strong>{simResult.remaining_missing_skills.length}</strong>
          </div>
        </div>
      )}
    </section>
  );
}
