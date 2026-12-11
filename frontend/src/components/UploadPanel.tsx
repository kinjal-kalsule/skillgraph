import { useState, type ChangeEvent, type FormEvent } from "react";
import { FileText, Loader2, Sparkles, Upload } from "lucide-react";
import type { RoleSummary } from "../types/skillgraph";

const SAMPLE_RESUME = `Kinjal Kalsule — B.Tech CSE (3rd Year)
Skills: Python, SQL, Git, GitHub, HTML5, CSS3, JavaScript, REST APIs, Data Structures & Algorithms (250+ LeetCode problems), Object-Oriented Design.
Projects:
1. Campus Event Portal: Built backend REST APIs with Python and FastAPI, managed user sessions, and wrote unit tests with pytest.
2. Library Search CLI: Implemented graph/tree indexing and SQLite storage in Python.`;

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

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const handleLoadSample = () => {
    setResumeText(SAMPLE_RESUME);
    setSelectedFile(null);
    if (selectedRole) {
      setJobDescription(selectedRole.sample_jd);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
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
    <section className="sg-card">
      <div className="sg-card-header">
        <div>
          <h2>1. Resume & Target Role Input</h2>
          <p className="sg-muted">
            Upload a PDF/DOCX/TXT resume or paste resume text to extract canonical skills and compute your gap graph.
          </p>
        </div>
        <button type="button" className="sg-btn sg-btn-secondary" onClick={handleLoadSample}>
          <Sparkles size={15} />
          Load Sample CSE Resume
        </button>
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
          <label htmlFor="resume-file">Upload Resume File (PDF, DOCX, TXT — optional if pasting below)</label>
          <label className="sg-upload-dropzone" htmlFor="resume-file">
            <Upload size={18} />
            <span>
              {selectedFile
                ? `Selected: ${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                : "Choose PDF, DOCX, or TXT resume"}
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
            rows={7}
            value={resumeText}
            onChange={(e) => {
              setResumeText(e.target.value);
              if (e.target.value.trim()) setSelectedFile(null);
            }}
            placeholder="Paste your skills, projects, coursework, and internships here..."
          />
        </div>

        <div className="sg-field">
          <label htmlFor="jd-text">Custom Job Description (optional — defaults to target role template)</label>
          <textarea
            id="jd-text"
            rows={7}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder={selectedRole?.sample_jd || "Paste an industry job description to match against..."}
          />
        </div>

        <div className="sg-span-2 sg-actions">
          <button type="submit" className="sg-btn sg-btn-primary" disabled={!canSubmit}>
            {loading ? <Loader2 size={16} className="sg-spin" /> : <Sparkles size={16} />}
            {loading ? "Analyzing Skills & Graph..." : "Run SkillGap Analysis"}
          </button>
        </div>
      </form>
    </section>
  );
}
