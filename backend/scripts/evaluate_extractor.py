"""Evaluate NLP skill extraction Precision, Recall, and F1 on labeled sample resumes."""

from dataclasses import dataclass

from app.services.extractor import get_skill_extractor


@dataclass(frozen=True)
class LabeledSample:
    name: str
    text: str
    expected_skills: set[str]


BENCHMARK_SAMPLES = [
    LabeledSample(
        name="Backend Intern Resume",
        text=(
            "Built REST APIs in Python using FastAPI and PostgreSQL. Implemented Redis caching, "
            "wrote unit tests with pytest, containerized services with Docker, and managed code via GitHub. "
            "Practiced Data Structures & Algorithms on LeetCode."
        ),
        expected_skills={"python", "fastapi", "rest_api", "postgresql", "redis", "testing", "docker", "git", "dsa"},
    ),
    LabeledSample(
        name="Full-Stack Student Resume",
        text=(
            "Developed responsive UIs with React.js, TypeScript, HTML5, CSS3, and Next.js. "
            "Created Node.js/Express REST APIs backed by MongoDB and SQL databases."
        ),
        expected_skills={"react", "typescript", "html_css", "nextjs", "nodejs", "rest_api", "mongodb", "sql"},
    ),
    LabeledSample(
        name="AI/NLP Student Resume",
        text=(
            "Trained machine learning classifiers with Scikit-learn, NumPy, and Pandas. "
            "Built a semantic search engine using PyTorch, spaCy, and Sentence Transformers for NLP tasks."
        ),
        expected_skills={"scikit_learn", "numpy_pandas", "pytorch", "spacy", "sentence_transformers", "nlp"},
    ),
]


def run_benchmark() -> None:
    extractor = get_skill_extractor()
    tp_total = 0
    fp_total = 0
    fn_total = 0

    for sample in BENCHMARK_SAMPLES:
        predicted = {skill.id for skill in extractor.extract(sample.text)}
        tp = len(predicted & sample.expected_skills)
        fp = len(predicted - sample.expected_skills)
        fn = len(sample.expected_skills - predicted)
        tp_total += tp
        fp_total += fp
        fn_total += fn

        precision = tp / (tp + fp) if (tp + fp) else 0.0
        recall = tp / (tp + fn) if (tp + fn) else 0.0
        print(f"{sample.name}: P={precision:.2f}, R={recall:.2f}, missed={sorted(sample.expected_skills - predicted)}")

    micro_p = tp_total / (tp_total + fp_total) if (tp_total + fp_total) else 0.0
    micro_r = tp_total / (tp_total + fn_total) if (tp_total + fn_total) else 0.0
    f1 = (2 * micro_p * micro_r / (micro_p + micro_r)) if (micro_p + micro_r) else 0.0
    print(f"\nMicro Precision={micro_p:.3f} | Recall={micro_r:.3f} | F1={f1:.3f}")


if __name__ == "__main__":
    run_benchmark()
