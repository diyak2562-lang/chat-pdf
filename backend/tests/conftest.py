import os, sys, tempfile
# Isolate DB per test session BEFORE importing main
_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp.close()
os.environ["CHATPDF_DB"] = _tmp.name
os.environ.setdefault("OPENAI_API_KEY", "test-key")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import main  # noqa
from fastapi.testclient import TestClient
import pytest

@pytest.fixture()
def client():
    return TestClient(main.app)

@pytest.fixture()
def sample_doc(client):
    r = client.post("/api/sample", json={"session_id": "test-session-1"})
    assert r.status_code == 200, r.text
    return r.json()

def make_pdf_bytes(text="Photosynthesis is how plants make food using sunlight and chlorophyll. "*20):
    import pymupdf
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text, fontsize=11)
    return doc.tobytes()
