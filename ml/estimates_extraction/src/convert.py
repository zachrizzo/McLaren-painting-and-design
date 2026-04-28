"""Convert estimate source files (PDF/DOCX/DOC) to plain text, with on-disk
caching keyed on the SHA-256 of the source bytes.

Cache miss policy: when a file's bytes change, its hash changes and a fresh
extraction is performed automatically."""

from __future__ import annotations

import hashlib
import shutil
import subprocess
import tempfile
from pathlib import Path

import fitz  # PyMuPDF
from docx import Document


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def pdf_to_text(path: Path) -> str:
    parts: list[str] = []
    with fitz.open(path) as doc:
        for page in doc:
            parts.append(page.get_text("text"))
    return "\n".join(parts)


def docx_to_text(path: Path) -> str:
    doc = Document(str(path))
    return "\n".join(p.text for p in doc.paragraphs)


def doc_to_text(path: Path) -> str:
    """Convert legacy .doc using LibreOffice headless. Requires `libreoffice`
    on PATH (install via `brew install --cask libreoffice` on macOS)."""
    if shutil.which("libreoffice") is None:
        raise RuntimeError(
            "libreoffice not found on PATH. Install with: brew install --cask libreoffice"
        )
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            [
                "libreoffice",
                "--headless",
                "--convert-to",
                "txt",
                "--outdir",
                tmp,
                str(path),
            ],
            check=True,
            capture_output=True,
        )
        out = Path(tmp) / (path.stem + ".txt")
        if not out.exists():
            raise RuntimeError(f"libreoffice produced no output for {path}")
        return out.read_text(encoding="utf-8", errors="replace")


def file_to_text(path: Path, cache_dir: Path) -> str:
    """Dispatch to the right converter and cache the result.

    cache key: sha256 of the source bytes. On cache hit, the cached text is
    returned without invoking the converter."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    digest = sha256_of(path)
    cache_path = cache_dir / f"{digest}.txt"
    if cache_path.exists():
        return cache_path.read_text(encoding="utf-8")

    ext = path.suffix.lower()
    if ext == ".pdf":
        text = pdf_to_text(path)
    elif ext == ".docx":
        text = docx_to_text(path)
    elif ext == ".doc":
        text = doc_to_text(path)
    else:
        raise ValueError(f"Unsupported file type: {ext}")

    cache_path.write_text(text, encoding="utf-8")
    return text
