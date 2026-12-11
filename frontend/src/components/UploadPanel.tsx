import { useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { FileText, Loader2, Sparkles, Upload, X } from "lucide-react";
import type { RoleSummary } from "../types/skillgraph";

const SAMPLE_PROFILES: Record<string, { label: string; roleId: string; resume: string }> = {
  backend: {
    label: "Backend CSE Student",
    roleId: "backend_engineer",
    resume: `Kinjal Kalsule — B.Tech CSE (3rd Year)
Skills: Python, SQL, Git, GitHub, HTML5, CSS3, JavaScript, REST APIs, Data Structures & Algorithms (250+ LeetCode problems), Object-Oriented Design.
Projects:
1. Campus Event Portal: Built backend REST APIs with Python and FastAPI, managed user sessions, and wrote unit tests with pytest.
2. Library Search CLI: Implemented graph/tree indexing and SQLite storage in Python.`,
  },
  fullstack: {
    label: "Full-Stack Student",
    roleId: "fullstack_engineer",
    resume: `Aarav Sharma — B.Tech CSE (3rd Year)
Skills: JavaScript (ES6+), TypeScript, React.js, HTML5, CSS3, TailwindCSS, Git, GitHub, REST APIs, SQL.
Projects:
1. StudySync Board: Built an interactive React.js + TypeScript Kanban workspace with responsive CSS layouts.
2. Hostel Feedback App: Created Express/Node.js endpoints with MongoDB storage.`,
  },
  aiml: {
    label: "AI / ML Student",
    roleId: "ai_ml_engineer",
    resume: `Diya Patel — B.Tech CSE (3rd Year)
Skills: Python, NumPy, Pandas, Scikit-learn, NLP, Git, SQL, FastAPI.
Projects:
1. Fake News Classifier: Trained TF-IDF and logistic regression pipelines in Scikit-learn achieving 91% F1 score.
2. Resume Parser Prototype: Experimented with spaCy tokenization and entity extraction.`,
  },
};

interface UploadPanelProps {
  roles: RoleSummary[];
  selectedRoleId: string;
  onRoleChange: (roleId: string) => void;
  onAnalyzeText: (payload: {
    resume_text: string;
    target_role_id: string;
    job_description?: string;
    candidate_label: string;
  }) => Promise<void>;
  onAnalyzeFile: (formData: FormData) => Promise<void>;
  loading: boolean;
}

export function UploadPanel({
  roles,
  selectedRoleId,
  onRoleChange,
  onAnalyzeText,
  onAnalyzeFile,
  loading,
}: UploadPanelProps) {
  const [candidateLabel, setCandidateLabel] = useState("3rd-Year CSE Profile");
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const applySample = (key: keyof typeof SAMPLE_PROFILES) => {
    const sample = SAMPLE_PROFILES[key];
    setCandidateLabel(sample.label);
    setResumeText(sample.resume);
    setSelectedFile(null);
    onRoleChange(sample.roleId);
    const matchedRole = roles.find((r) => r.id === sample.roleId);
    if (matchedRole) {
      setJobDescription(matchedRole.sample_jd);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (selectedFile) {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("target_role_id", selectedRoleId);
      formData.append("candidate_label", candidateLabel);
      if (jobDescription.trim()) {
        formData.append("job_description", jobDescription.trim());
      }
      await onAnalyzeFile(formData);
      return;
    }

    await onAnalyzeText({
      resume_text: resumeText,
      target_role_id: selectedRoleId,
      job_description: jobDescription.trim() || undefined,
      candidate_label: candidateLabel,
    });
  };

  const canSubmit = !loading && (Boolean(selectedFile) || resumeText.trim().length >= 20);

  return (
    <section className="sg-card sg-card-hero">
      <div className="sg-card-header">
        <div>
          <h2>Resume & Target Role Workspace</h2>
          <p className="sg-muted">
            Drop a PDF/DOCX/TXT resume or pick a sample CSE persona to generate your skill DAG, roadmap, and interview prep.
          </p>
        </div>
        <div className="sg-sample-pills">
          <button type="button" className="sg-btn sg-btn-secondary" onClick={() => applySample("backend")}>
            <Sparkles size={14} /> Backend Sample
          </button>
          <button type="button" className="sg-btn sg-btn-secondary" onClick={() => applySample("fullstack")}>
            Full-Stack Sample
          </button>
          <button type="button" className="sg-btn sg-btn-secondary" onClick={() => applySample("aiml")}>
            AI/ML Sample
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="sg-form-grid">
        <div className="sg-field">
          <label htmlFor="candidate-label">Profile Label</label>
          <input
            id="candidate-label"
            type="text"
            value={candidateLabel}
            onChange={(e) => setCandidateLabel(e.target.value)}
            placeholder="e.g., 3rd-Year CSE Resume v2"
          />
        </div>

        <div className="sg-field">
          <label htmlFor="target-role">Target Career Role</label>
          <select
            id="target-role"
            value={selectedRoleId}
            onChange={(e) => onRoleChange(e.target.value)}
          >
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.title}
              </option>
            ))}
          </select>
        </div>

        <div className="sg-field sg-span-2">
          <div className="sg-label-row">
            <label htmlFor="resume-file">Upload Resume File (PDF, DOCX, TXT)</label>
            {selectedFile && (
              <button
                type="button"
                className="sg-link-btn"
                onClick={() => setSelectedFile(null)}
              >
                <X size={13} /> Clear file
              </button>
            )}
          </div>
          <label
            className={`sg-upload-dropzone ${isDragging ? "sg-dropzone-active" : ""} ${selectedFile ? "sg-dropzone-filled" : ""}`}
            htmlFor="resume-file"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <Upload size={18} />
            <span>
              {selectedFile
                ? `Ready to parse: ${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                : "Drag & drop PDF, DOCX, or TXT here — or click to browse"}
            </span>
            <input
              id="resume-file"
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleFileChange}
              hidden
            />
          </label>
        </div>

        <div className="sg-field">
          <label htmlFor="resume-text">
            <FileText size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Resume Text
          </label>
          <textarea
            id="resume-text"
            rows={6}
            value={resumeText}
            onChange={(e) => {
              setResumeText(e.target.value);
              if (e.target.value.trim()) setSelectedFile(null);
            }}
            placeholder="Paste your skills, projects, coursework, and internships here..."
          />
        </div>

        <div className="sg-field">
          <div className="sg-label-row">
            <label htmlFor="jd-text">Target Job Description (optional)</label>
            {selectedRole && (
              <button
                type="button"
                className="sg-link-btn"
                onClick={() => setJobDescription(selectedRole.sample_jd)}
              >
                Fill role JD
              </button>
            )}
          </div>
          <textarea
            id="jd-text"
            rows={6}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder={selectedRole?.sample_jd || "Paste an industry job description to match against..."}
          />
        </div>

        <div className="sg-span-2 sg-actions">
          <span className="sg-muted">
            {selectedFile
              ? "File upload selected — NLP parser will extract text automatically."
              : `${resumeText.trim().length} chars entered`}
          </span>
          <button type="submit" className="sg-btn sg-btn-primary sg-btn-lg" disabled={!canSubmit}>
            {loading ? <Loader2 size={16} className="sg-spin" /> : <Sparkles size={16} />}
            {loading ? "Analyzing Skills & DAG..." : "Run SkillGap Analysis"}
          </button>
        </div>
      </form>
    </section>
  );
}
