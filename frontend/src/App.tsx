import { useEffect, useState } from "react";
import { History, AlertCircle } from "lucide-react";
import {
  analyzeText,
  analyzeUpload,
  fetchHistory,
  fetchRoles,
  simulateSkills,
} from "./api/client";
import { Header } from "./components/Header";
import { BulletTailorPanel } from "./components/BulletTailorPanel";
import { MockInterviewPanel } from "./components/MockInterviewPanel";
import { ReadinessOverview } from "./components/ReadinessOverview";
import { RoadmapPanel } from "./components/RoadmapPanel";
import { SkillGraphView } from "./components/SkillGraphView";
import { UploadPanel } from "./components/UploadPanel";
import { WhatIfSimulator } from "./components/WhatIfSimulator";
import type {
  AnalysisHistoryItem,
  AnalysisResponse,
  RoleSummary,
} from "./types/skillgraph";

export function App() {
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("backend_engineer");
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [lastResumeText, setLastResumeText] = useState("");
  const [history, setHistory] = useState<AnalysisHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = async () => {
    try {
      const items = await fetchHistory();
      setHistory(items);
    } catch {
      // History is optional on initial boot if backend isn't running yet
    }
  };

  useEffect(() => {
    fetchRoles()
      .then((data) => {
        setRoles(data);
        if (data.length > 0) {
          setSelectedRoleId(data[0].id);
        }
      })
      .catch((err: Error) => setError(err.message));

    loadHistory();
  }, []);

  const handleAnalyzeText = async (payload: {
    resume_text: string;
    target_role_id: string;
    job_description?: string;
    candidate_label: string;
  }) => {
    setLoading(true);
    setError(null);
    setLastResumeText(payload.resume_text);
    try {
      const res = await analyzeText(payload);
      setAnalysis(res);
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze resume.");
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeFile = async (formData: FormData) => {
    setLoading(true);
    setError(null);
    setLastResumeText("");
    try {
      const res = await analyzeUpload(formData);
      setAnalysis(res);
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze uploaded file.");
    } finally {
      setLoading(false);
    }
  };

  const handleSimulate = async (selectedGapSkills: string[]) => {
    if (!analysis) {
      throw new Error("No active analysis.");
    }
    return simulateSkills({
      current_skill_ids: analysis.extracted_skills.map((s) => s.id),
      simulated_add_skill_ids: selectedGapSkills,
      target_role_id: analysis.target_role_id,
    });
  };

  return (
    <div className="sg-shell">
      <Header />

      <main className="sg-main">
        {error && (
          <div className="sg-alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <UploadPanel
          roles={roles}
          selectedRoleId={selectedRoleId}
          onRoleChange={setSelectedRoleId}
          onAnalyzeText={handleAnalyzeText}
          onAnalyzeFile={handleAnalyzeFile}
          loading={loading}
        />

        {analysis && (
          <>
            <ReadinessOverview analysis={analysis} />
            <SkillGraphView graph={analysis.skill_graph} />
            <WhatIfSimulator
              key={analysis.analysis_id}
              analysis={analysis}
              onSimulate={handleSimulate}
            />
            <RoadmapPanel
              roadmap={analysis.roadmap}
              totalHours={analysis.total_learning_hours}
            />
            <BulletTailorPanel
              key={`tailor-${analysis.analysis_id}`}
              analysis={analysis}
              resumeSourceText={lastResumeText}
            />
            <MockInterviewPanel
              key={`interview-${analysis.analysis_id}`}
              analysis={analysis}
            />
          </>
        )}

        {history.length > 0 && (
          <section className="sg-card">
            <div className="sg-card-header">
              <div>
                <h2>
                  <History size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />
                  Recent Profile Analyses
                </h2>
                <p className="sg-muted">Persisted in PostgreSQL / SQLite for progress tracking.</p>
              </div>
            </div>
            <div className="sg-table-wrap">
              <table className="sg-table">
                <thead>
                  <tr>
                    <th>Profile</th>
                    <th>Target Role</th>
                    <th>Readiness</th>
                    <th>Matched</th>
                    <th>Missing</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td>{item.candidate_label}</td>
                      <td>{item.target_role_title}</td>
                      <td><strong>{item.readiness_score}%</strong></td>
                      <td>{item.matched_count}</td>
                      <td>{item.missing_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
