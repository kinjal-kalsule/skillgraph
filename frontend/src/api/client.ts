import type {
  AnalysisHistoryItem,
  AnalysisResponse,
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
