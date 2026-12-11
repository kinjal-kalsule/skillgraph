import type {
  AnalysisHistoryItem,
  AnalysisResponse,
  BulletTailorResponse,
  InterviewEvaluateResponse,
  InterviewQuestion,
  InterviewStatsResponse,
  RoleSummary,
  SimulateResponse,
} from "../types/skillgraph";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, init);
  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody.detail || `Request failed with status ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export function fetchRoles(): Promise<RoleSummary[]> {
  return requestJson<RoleSummary[]>("/api/v1/roles");
}

export function fetchHistory(): Promise<AnalysisHistoryItem[]> {
  return requestJson<AnalysisHistoryItem[]>("/api/v1/history");
}

export function analyzeText(payload: {
  resume_text: string;
  target_role_id: string;
  job_description?: string;
  candidate_label?: string;
}): Promise<AnalysisResponse> {
  return requestJson<AnalysisResponse>("/api/v1/analyze/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function analyzeUpload(formData: FormData): Promise<AnalysisResponse> {
  return requestJson<AnalysisResponse>("/api/v1/analyze/upload", {
    method: "POST",
    body: formData,
  });
}

export function simulateSkills(payload: {
  current_skill_ids: string[];
  simulated_add_skill_ids: string[];
  target_role_id: string;
  job_description?: string;
}): Promise<SimulateResponse> {
  return requestJson<SimulateResponse>("/api/v1/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function generateInterview(payload: {
  target_role_id: string;
  missing_skill_ids: string[];
  matched_skill_ids: string[];
  limit?: number;
}): Promise<InterviewQuestion[]> {
  return requestJson<InterviewQuestion[]>("/api/v1/interview/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function evaluateInterview(payload: {
  question_id: string;
  target_role_id: string;
  user_answer: string;
}): Promise<InterviewEvaluateResponse> {
  return requestJson<InterviewEvaluateResponse>("/api/v1/interview/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function fetchInterviewStats(): Promise<InterviewStatsResponse> {
  return requestJson<InterviewStatsResponse>("/api/v1/interview/stats");
}

export function tailorBullets(payload: {
  resume_text: string;
  target_role_id: string;
  job_description?: string;
}): Promise<BulletTailorResponse> {
  return requestJson<BulletTailorResponse>("/api/v1/tailor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function downloadPdfReport(analysis: AnalysisResponse): Promise<void> {
  const response = await fetch(`${API_BASE}/api/v1/report/pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(analysis),
  });
  if (!response.ok) {
    throw new Error(`Failed to generate PDF report (${response.status})`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "skillgraph-readiness-report.pdf";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
