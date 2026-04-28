import shutil
from pathlib import Path

import pytest

from src.convert import (
    pdf_to_text,
    docx_to_text,
    doc_to_text,
    file_to_text,
)


FIXTURES = Path(__file__).parent / "fixtures"


def test_pdf_to_text_extracts_text():
    text = pdf_to_text(FIXTURES / "sample.pdf")
    assert "Estimate" in text
    assert "572" in text


def test_docx_to_text_extracts_text():
    text = docx_to_text(FIXTURES / "sample.docx")
    assert "Estimate" in text
    assert "999" in text


@pytest.mark.skipif(shutil.which("libreoffice") is None, reason="libreoffice not installed")
def test_doc_to_text_runs_libreoffice(tmp_path):
    # We synthesize a .doc by exporting the docx via libreoffice headless.
    src = FIXTURES / "sample.docx"
    out_dir = tmp_path / "doc_out"
    out_dir.mkdir()
    import subprocess
    subprocess.run(
        ["libreoffice", "--headless", "--convert-to", "doc", "--outdir", str(out_dir), str(src)],
        check=True,
        capture_output=True,
    )
    doc_path = out_dir / "sample.doc"
    assert doc_path.exists()
    text = doc_to_text(doc_path)
    assert "Estimate" in text


def test_file_to_text_dispatches_by_extension(tmp_path):
    text = file_to_text(FIXTURES / "sample.pdf", cache_dir=tmp_path)
    assert "Estimate" in text


def test_file_to_text_caches(tmp_path):
    cache_dir = tmp_path / "c"
    cache_dir.mkdir()
    file_to_text(FIXTURES / "sample.pdf", cache_dir=cache_dir)
    cached = list(cache_dir.glob("*.txt"))
    assert len(cached) == 1
    # second call returns cached content (delete source bytes are unaffected)
    text2 = file_to_text(FIXTURES / "sample.pdf", cache_dir=cache_dir)
    assert "Estimate" in text2
