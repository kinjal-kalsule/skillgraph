export interface ResourceLink {
  title: string;
  url: string;
}

export interface ExtractedSkill {
  id: string;
  name: string;
  category: string;
  confidence: number;
  matched_aliases: string[];
}

export interface ScoreBreakdown {
  readiness_score: number;
  weighted_skill_coverage: number;
  semantic_similarity: number;
  tfidf_overlap: number;
  embedding_backend: string;
}

export interface RoleRecommendation {
  role_id: string;
  title: string;
  description: string;
  fit_score: number;
  weighted_coverage: number;
  semantic_similarity: number;
  matched_skills: string[];
  missing_skills: string[];
}

export interface GraphNodeData {
  id: string;
  label: string;
  category: string;
  status: "mastered" | "target_gap" | "prerequisite_gap" | "related";
  difficulty: string;
  estimated_hours: number;
  weight: number;
  level: number;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
}

export interface SkillGraphPayload {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  is_acyclic: boolean;
}

export interface RoadmapStep {
  order: number;
  skill_id: string;
  skill_name: string;
  category: string;
  difficulty: string;
  estimated_hours: number;
  priority: "critical" | "high" | "foundational";
  prerequisites: string[];
  unlocks: string[];
  resources: ResourceLink[];
}

export interface AnalysisResponse {
  analysis_id: string;
  candidate_label: string;
  target_role_id: string;
  target_role_title: string;
  scores: ScoreBreakdown;
  extracted_skills: ExtractedSkill[];
  jd_required_skills: ExtractedSkill[];
  matched_skill_ids: string[];
  missing_skill_ids: string[];
  roadmap: RoadmapStep[];
  total_learning_hours: number;
  skill_graph: SkillGraphPayload;
  role_recommendations: RoleRecommendation[];
  created_at: string;
}

export interface RoleSummary {
  id: string;
  title: string;
  description: string;
  required_skills: Record<string, number>;
  sample_jd: string;
}

export interface SimulateResponse {
  target_role_id: string;
  baseline_readiness: number;
  projected_readiness: number;
  readiness_delta: number;
  newly_unlocked_skills: string[];
  remaining_missing_skills: string[];
  updated_role_recommendations: RoleRecommendation[];
}

export interface AnalysisHistoryItem {
  id: string;
  candidate_label: string;
  target_role_id: string;
  target_role_title: string;
  readiness_score: number;
  matched_count: number;
  missing_count: number;
  created_at: string;
}

export interface InterviewQuestion {
  id: string;
  skill_id: string;
  skill_name: string;
  difficulty: string;
  question: string;
  follow_up: string;
  is_gap_skill: boolean;
}

export interface InterviewEvaluateResponse {
  attempt_id: string;
  question_id: string;
  skill_id: string;
  score: number;
  concept_coverage_pct: number;
  semantic_alignment_pct: number;
  covered_concepts: string[];
  missed_concepts: string[];
  feedback: string;
  sample_answer: string;
  follow_up: string;
  created_at: string;
}

export interface SkillPerformanceStat {
  skill_id: string;
  attempts: number;
  average_score: number;
}

export interface InterviewStatsResponse {
  total_attempts: number;
  average_score: number;
  by_skill: SkillPerformanceStat[];
}

export interface BulletSuggestion {
  focus_skill_id: string;
  focus_skill_name: string;
  category: string;
  action_type: string;
  rationale: string;
  suggested_bullet: string;
}

export interface BulletTailorResponse {
  target_role_id: string;
  target_role_title: string;
  detected_action_verbs: string[];
  has_quantified_metrics: boolean;
  ats_keywords_present: string[];
  ats_keywords_missing: string[];
  suggestions: BulletSuggestion[];
}
