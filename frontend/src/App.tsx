import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileEdit,
  Gauge,
  History,
  Layers,
  MessageSquare,
  Network,
  Target,
} from "lucide-react";
import {
  analyzeText,
  analyzeUpload,
  fetchHistory,
  fetchRoles,
  simulateSkills,
} from "./api/client";
import { BulletTailorPanel } from "./components/BulletTailorPanel";
import { Header } from "./components/Header";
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

type WorkspaceTab = "overview" | "graph" | "roadmap" | "tailor" | "interview";

export function App() {
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("backend_engineer");
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [lastResumeText, setLastResumeText] = useState("");
  const [history, setHistory] = useState<AnalysisHistoryItem[]>([]);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const [apiOnline, setApiOnline] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = async () => {
    try {
      const items = await fetchHistory();
      setHistory(items);
    } catch {
      // Optional on startup
    }
  };

  useEffect(() => {
    fetchRoles()
      .then((data) => {
        setRoles(data);
        setApiOnline(true);
        if (data.length > 0) {
          setSelectedRoleId(data[0].id);
        }
      })
      .catch((err: Error) => {
        setApiOnline(false);
        setError(err.message);
      });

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
      setSelectedRoleId(res.target_role_id);
      setActiveTab("overview");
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
      setSelectedRoleId(res.target_role_id);
      setActiveTab("overview");
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze uploaded file.");
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchRole = async (newRoleId: string) => {
    if (!analysis || newRoleId === analysis.target_role_id) return;
    const fallbackText = `Skills: ${analysis.extracted_skills.map((s) => s.name).join(", ")}.`;
    await handleAnalyzeText({
      resume_text: lastResumeText || fallbackText,
      target_role_id: newRoleId,
      candidate_label: analysis.candidate_label,
    });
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
      <Header apiOnline={apiOnline} />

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
            <section className="sg-kpi-strip">
              <div className="sg-kpi-card">
                <Gauge size={18} className="sg-text-indigo" />
                <div>
                  <span className="sg-kpi-label">Readiness Score</span>
                  <strong className="sg-kpi-value">{Math.round(analysis.scores.readiness_score)}%</strong>
                </div>
              </div>
              <div className="sg-kpi-card">
                <CheckCircle2 size={18} className="sg-text-green" />
                <div>
                  <span className="sg-kpi-label">Matched Skills</span>
                  <strong className="sg-kpi-value">{analysis.matched_skill_ids.length}</strong>
                </div>
              </div>
              <div className="sg-kpi-card">
                <Target size={18} className="sg-text-red" />
                <div>
                  <span className="sg-kpi-label">Skill Gaps</span>
                  <strong className="sg-kpi-value">{analysis.missing_skill_ids.length}</strong>
                </div>
              </div>
              <div className="sg-kpi-card">
                <Clock size={18} className="sg-text-amber" />
                <div>
                  <span className="sg-kpi-label">Roadmap Effort</span>
                  <strong className="sg-kpi-value">{analysis.total_learning_hours}h</strong>
                </div>
              </div>
            </section>

            <nav className="sg-tabs" aria-label="Analysis Workspace">
              <button
                type="button"
                className={`sg-tab ${activeTab === "overview" ? "sg-tab-active" : ""}`}
                onClick={() => setActiveTab("overview")}
              >
                <Gauge size={15} /> Overview & Career Fit
              </button>
              <button
                type="button"
                className={`sg-tab ${activeTab === "graph" ? "sg-tab-active" : ""}`}
                onClick={() => setActiveTab("graph")}
              >
                <Network size={15} /> Skill DAG & Simulator
              </button>
              <button
                type="button"
                className={`sg-tab ${activeTab === "roadmap" ? "sg-tab-active" : ""}`}
                onClick={() => setActiveTab("roadmap")}
              >
                <Layers size={15} /> Learning Roadmap ({analysis.roadmap.length})
              </button>
              <button
                type="button"
                className={`sg-tab ${activeTab === "tailor" ? "sg-tab-active" : ""}`}
                onClick={() => setActiveTab("tailor")}
              >
                <FileEdit size={15} /> Resume Tailor
              </button>
              <button
                type="button"
                className={`sg-tab ${activeTab === "interview" ? "sg-tab-active" : ""}`}
                onClick={() => setActiveTab("interview")}
              >
                <MessageSquare size={15} /> Mock Interview
              </button>
            </nav>

            {activeTab === "overview" && (
              <ReadinessOverview analysis={analysis} onSelectRole={handleSwitchRole} />
            )}

            {activeTab === "graph" && (
              <div className="sg-stack">
                <SkillGraphView graph={analysis.skill_graph} />
                <WhatIfSimulator
                  key={analysis.analysis_id}
                  analysis={analysis}
                  onSimulate={handleSimulate}
                />
              </div>
            )}

            {activeTab === "roadmap" && (
              <RoadmapPanel
                roadmap={analysis.roadmap}
                totalHours={analysis.total_learning_hours}
              />
            )}

            {activeTab === "tailor" && (
              <BulletTailorPanel
                key={`tailor-${analysis.analysis_id}`}
                analysis={analysis}
                resumeSourceText={lastResumeText}
              />
            )}

            {activeTab === "interview" && (
              <MockInterviewPanel
                key={`interview-${analysis.analysis_id}`}
                analysis={analysis}
              />
            )}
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
                      <td>
                        <span className="sg-mono-score">{item.readiness_score}%</span>
                      </td>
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
