from __future__ import annotations

import io
import os
import re
from typing import Optional

import structlog
from PyPDF2 import PdfReader

from app.config import get_settings

logger = structlog.get_logger()


class ResumeParser:
    """Parses resume files (PDF, DOCX, TXT) into plain text."""

    SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}

    def __init__(self):
        self.settings = get_settings()
        os.makedirs(self.settings.upload_dir, exist_ok=True)

    async def parse(self, file_bytes: bytes, filename: str) -> str:
        """Parse a resume file into plain text."""
        ext = os.path.splitext(filename)[1].lower()

        if ext not in self.SUPPORTED_EXTENSIONS:
            raise ValueError(
                f"Unsupported file type: {ext}. Supported: {', '.join(self.SUPPORTED_EXTENSIONS)}"
            )

        if ext == ".pdf":
            return self._parse_pdf(file_bytes)
        elif ext == ".docx":
            return self._parse_docx(file_bytes)
        elif ext in (".txt", ".md"):
            return file_bytes.decode("utf-8", errors="replace")
        else:
            raise ValueError(f"Unsupported file type: {ext}")

    def _parse_pdf(self, file_bytes: bytes) -> str:
        """Extract text from a PDF file."""
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            pages = []
            for page in reader.pages:
                text = page.extract_text()
                if text:
                    pages.append(text)
            full_text = "\n\n".join(pages)
            return self._clean_text(full_text)
        except Exception as e:
            logger.error("Failed to parse PDF", error=str(e))
            raise ValueError(f"Failed to parse PDF: {e}")

    def _parse_docx(self, file_bytes: bytes) -> str:
        """Extract text from a DOCX file."""
        try:
            from docx import Document
            doc = Document(io.BytesIO(file_bytes))
            paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
            full_text = "\n".join(paragraphs)
            return self._clean_text(full_text)
        except Exception as e:
            logger.error("Failed to parse DOCX", error=str(e))
            raise ValueError(f"Failed to parse DOCX: {e}")

    @staticmethod
    def _clean_text(text: str) -> str:
        """Clean extracted text: normalize whitespace, remove artifacts."""
        text = re.sub(r"\r\n", "\n", text)
        text = re.sub(r"[ \t]+", " ", text)
        text = re.sub(r"\n{3,}", "\n\n", text)
        return text.strip()

    async def save_file(self, file_bytes: bytes, filename: str) -> str:
        """Save uploaded file to disk and return the path."""
        safe_name = re.sub(r"[^\w\-.]", "_", filename)
        path = os.path.join(self.settings.upload_dir, safe_name)
        with open(path, "wb") as f:
            f.write(file_bytes)
        return path
