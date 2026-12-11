"""Resume document parser supporting PDF, DOCX, and plain text uploads."""

from io import BytesIO
from pathlib import Path


SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}


class UnsupportedResumeFormatError(ValueError):
    """Raised when an uploaded resume uses an unsupported file extension."""


def extract_text_from_bytes(filename: str, content: bytes) -> str:
    """Extract normalized UTF-8 text from PDF, DOCX, or plain text bytes."""
    ext = Path(filename or "resume.txt").suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise UnsupportedResumeFormatError(
            f"Unsupported file type '{ext}'. Allowed formats: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
        )

    if ext == ".pdf":
        import fitz  # PyMuPDF

        with fitz.open(stream=content, filetype="pdf") as doc:
            pages = [page.get_text("text") for page in doc]
        return _normalize_whitespace("\n".join(pages))

    if ext == ".docx":
        from docx import Document

        doc = Document(BytesIO(content))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    paragraphs.append(" | ".join(cells))
        return _normalize_whitespace("\n".join(paragraphs))

    return _normalize_whitespace(content.decode("utf-8", errors="replace"))


def _normalize_whitespace(text: str) -> str:
    lines = [line.strip() for line in text.splitlines()]
    return "\n".join(line for line in lines if line)
