import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, MessageSquare, Send, Trophy } from "lucide-react";
import { evaluateInterview, fetchInterviewStats, generateInterview } from "../api/client";
import type {
  AnalysisResponse,
  InterviewEvaluateResponse,
  InterviewQuestion,
  InterviewStatsResponse,
} from "../types/skillgraph";

interface MockInterviewPanelProps {
  analysis: AnalysisResponse;
}

export function MockInterviewPanel({ analysis }: MockInterviewPanelProps) {
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [evaluation, setEvaluation] = useState<InterviewEvaluateResponse | null>(null);
  const [stats, setStats] = useState<InterviewStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStats = () => {
    fetchInterviewStats().then(setStats).catch(() => {});
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setEvaluation(null);
    setAnswer("");
    try {
      const items = await generateInterview({
        target_role_id: analysis.target_role_id,
        missing_skill_ids: analysis.missing_skill_ids,
        matched_skill_ids: analysis.matched_skill_ids,
        limit: 5,
      });
      setQuestions(items);
      setActiveIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate mock interview.");
    } finally {
      setLoading(false);
    }
  };

  const activeQuestion = questions[activeIndex];

  const handleSubmitAnswer = async () => {
    if (!activeQuestion || answer.trim().length < 10) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await evaluateInterview({
        question_id: activeQuestion.id,
        target_role_id: analysis.target_role_id,
        user_answer: answer,
      });
      setEvaluation(res);
      loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate answer.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="sg-card">
      <div className="sg-card-header">
        <div>
          <h2>
            <MessageSquare size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Targeted Technical Mock Interview
          </h2>
          <p className="sg-muted">
            Practice questions prioritized around your detected skill gaps with rubric + semantic scoring.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {stats && stats.total_attempts > 0 && (
            <span className="sg-pill sg-pill-info">
              <Trophy size={13} /> {stats.total_attempts} attempts · Avg {stats.average_score}%
            </span>
          )}
          <button type="button" className="sg-btn sg-btn-primary" onClick={handleGenerate} disabled={loading}>
            {loading ? <Loader2 size={15} className="sg-spin" /> : <MessageSquare size={15} />}
            {questions.length > 0 ? "Refresh Question Set" : "Start Mock Interview"}
          </button>
        </div>
      </div>

      {error && <p className="sg-text-red">{error}</p>}

      {activeQuestion && (
        <div className="sg-interview-box">
          <div className="sg-roadmap-head">
            <div className="sg-roadmap-title">
              <span className="sg-step-num">Q{activeIndex + 1}/{questions.length}</span>
              <strong>{activeQuestion.skill_name}</strong>
            </div>
            <div className="sg-roadmap-badges">
              {activeQuestion.is_gap_skill && <span className="sg-priority sg-priority-critical">Skill Gap Focus</span>}
              <span className="sg-pill">{activeQuestion.difficulty}</span>
            </div>
          </div>

          <p className="sg-interview-question">{activeQuestion.question}</p>

          <div className="sg-field">
            <label htmlFor="interview-answer">Your Technical Response</label>
            <textarea
              id="interview-answer"
              rows={4}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Explain the core concepts, trade-offs, and concrete examples (min 10 chars)..."
            />
          </div>

          <div className="sg-interview-actions">
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="sg-btn sg-btn-secondary"
                disabled={activeIndex === 0}
                onClick={() => {
                  setActiveIndex((i) => i - 1);
                  setEvaluation(null);
                  setAnswer("");
                }}
              >
                Previous
              </button>
              <button
                type="button"
                className="sg-btn sg-btn-secondary"
                disabled={activeIndex >= questions.length - 1}
                onClick={() => {
                  setActiveIndex((i) => i + 1);
                  setEvaluation(null);
                  setAnswer("");
                }}
              >
                Next Question
              </button>
            </div>

            <button
              type="button"
              className="sg-btn sg-btn-primary"
              disabled={submitting || answer.trim().length < 10}
              onClick={handleSubmitAnswer}
            >
              {submitting ? <Loader2 size={15} className="sg-spin" /> : <Send size={15} />}
              Evaluate Answer
            </button>
          </div>

          {evaluation && (
            <div className="sg-eval-card">
              <div className="sg-sim-result" style={{ marginTop: 0 }}>
                <div>
                  <span className="sg-muted">Overall Score</span>
                  <strong className="sg-text-green">{evaluation.score}%</strong>
                </div>
                <div>
                  <span className="sg-muted">Concept Coverage</span>
                  <strong>{evaluation.concept_coverage_pct}%</strong>
                </div>
                <div>
                  <span className="sg-muted">Semantic Alignment</span>
                  <strong>{evaluation.semantic_alignment_pct}%</strong>
                </div>
                <div>
                  <span className="sg-muted">Covered Concepts</span>
                  <strong>{evaluation.covered_concepts.length}</strong>
                </div>
              </div>

              <p style={{ margin: "12px 0 6px" }}>
                <CheckCircle2 size={15} className="sg-text-green" style={{ verticalAlign: "middle", marginRight: 6 }} />
                <strong>Feedback:</strong> {evaluation.feedback}
              </p>
              <p className="sg-muted">
                <strong>Model Reference:</strong> {evaluation.sample_answer}
              </p>
              <p className="sg-muted" style={{ marginTop: 6 }}>
                <strong>Interviewer Follow-Up:</strong> {evaluation.follow_up}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
