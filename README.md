# SkillGraph — AI-Powered Career Intelligence & Skill Gap Platform

SkillGraph analyzes student resumes (PDF, DOCX, or plain text) against industry roles and job descriptions using **NLP skill canonicalization**, **hybrid semantic matching**, and **Directed Acyclic Graph (DAG) prerequisite roadmaps**.

## Key Engineering Highlights

- **NLP Resume Parsing & Canonical Skill Extraction (`spaCy`)**: Parses PDF (`PyMuPDF`), DOCX (`python-docx`), and text resumes, normalizing skill aliases (e.g., `ReactJS` / `React.js` → `React.js`) with boundary-safe `PhraseMatcher` rules.
- **Hybrid Semantic & Weighted Matching (`Sentence Transformers` + `Scikit-learn`)**: Combines weighted role skill coverage (`55%`), SBERT embedding cosine similarity (`30%`), and TF-IDF n-gram overlap (`15%`), with automatic TF-IDF fallback in offline/CI environments.
- **DAG Prerequisite Roadmap Engine (`NetworkX`)**: Models skill dependencies as a validated Directed Acyclic Graph and uses priority-aware topological sorting (`lexicographical_topological_sort`) so foundational prerequisites precede advanced target skills.
- **Interactive Skill Graph & What-If Simulator (`React` + `React Flow`)**: Visualizes mastered vs. gap vs. prerequisite skills and lets students toggle skills to project readiness score gains.
- **Targeted Technical Mock Interview & Performance Tracking**: Generates skill-gap-focused interview questions, scores written responses via key-concept coverage + semantic alignment, and tracks attempt history in PostgreSQL/SQLite.
- **Resume Bullet Tailoring & PDF Report Export**: Audits action verbs, quantified metrics, and ATS keywords to generate tailored bullet templates, plus one-click downloadable PDF readiness & roadmap reports (`PyMuPDF`).
- **Production-Ready Packaging (`FastAPI` + `PostgreSQL` + `Docker Compose` + `GitHub Actions`)**: Includes persisted analysis history, automated `pytest` tests, and an extractor precision/recall/F1 benchmark script.

## Project Structure

```text
skillgraph/
├── .github/workflows/ci.yml
├── docker-compose.yml
├── backend/
│   ├── app/
│   │   ├── api/routes.py          # REST endpoints (/analyze/text, /analyze/upload, /simulate, /roles, /history)
│   │   ├── core/                  # Pydantic settings & SQLAlchemy DB setup
│   │   ├── data/                  # Canonical skill taxonomy DAG & 6 industry role profiles
│   │   ├── models/entities.py     # Persisted AnalysisRecord ORM model
│   │   ├── schemas/analysis.py    # Strict Pydantic request/response contracts
│   │   └── services/              # parser, extractor, matcher, graph_engine, analyzer
│   ├── scripts/evaluate_extractor.py
│   └── tests/
└── frontend/
    └── src/
        ├── api/client.ts
        ├── components/            # UploadPanel, ReadinessOverview, SkillGraphView, RoadmapPanel, WhatIfSimulator
        └── types/skillgraph.ts
```

## Quick Start

### Option 1: Docker Compose (Recommended)
```bash
cp .env.example .env
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend Swagger Docs: `http://localhost:8000/docs`

### Option 2: Local Development

**Backend**
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

## Running Tests & Benchmarks
```bash
cd backend
pytest
python -m scripts.evaluate_extractor
```
