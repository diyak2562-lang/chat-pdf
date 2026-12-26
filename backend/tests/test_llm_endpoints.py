"""LLM-dependent endpoints with a mocked model — no API cost, runs in CI."""
import json
import main
import pytest

@pytest.fixture(autouse=True)
def mock_llm(monkeypatch):
    def fake_ask(system, user, json_schema=None):
        if json_schema and json_schema["name"] == "quiz":
            return json.dumps({"questions": [
                {"question":"What is photosynthesis?","options":["A","B","C","D"],"correct_index":0,"explanation":"Because.","page":1,"topic":"Photosynthesis"},
                {"question":"Where does it happen?","options":["Roots","Leaves","Stem","Soil"],"correct_index":1,"explanation":"In chloroplasts.","page":1,"topic":"Photosynthesis"},
            ]})
        if json_schema and json_schema["name"] == "flashcards":
            return json.dumps({"cards":[{"front":"What is photosynthesis?","back":"Plants making food from sunlight.","page":1}]})
        return "Photosynthesis happens in chloroplasts (Page 1)."
    monkeypatch.setattr(main, "ask_model", fake_ask)
    monkeypatch.setattr(main, "llm_ready", lambda: True)
    return fake_ask

def test_chat_grounded(client, sample_doc):
    r = client.post("/api/chat", json={"doc_id": sample_doc["doc_id"], "question": "Where does photosynthesis happen?", "session_id": "test-session-1"})
    assert r.status_code == 200, r.text
    assert "chloroplasts" in r.json()["answer"]

def test_chat_not_found_no_llm_needed(client, sample_doc):
    r = client.post("/api/chat", json={"doc_id": sample_doc["doc_id"], "question": "zzzqqq unknownword12345", "session_id": "test-session-1"})
    # either grounded answer or explicit not-found — never a hallucinated 500
    assert r.status_code == 200

def test_quiz_and_exam(client, sample_doc):
    r = client.post("/api/quiz", json={"doc_id": sample_doc["doc_id"], "session_id": "test-session-1"})
    assert r.status_code == 200 and len(r.json()["questions"]) == 2
    r2 = client.post("/api/exam", json={"doc_id": sample_doc["doc_id"], "session_id": "test-session-1"})
    assert r2.status_code == 200 and r2.json()["kind"] == "exam"

def test_flashcards_flow(client, sample_doc):
    r = client.post("/api/flashcards", json={"doc_id": sample_doc["doc_id"], "session_id": "test-session-1"})
    assert r.status_code == 200, r.text
    card = r.json()["cards"][0]
    r2 = client.post("/api/flashcards/grade", json={"card_id": card["card_id"], "known": True})
    assert r2.status_code == 200 and r2.json()["box"] == 1
    r3 = client.post("/api/flashcards/grade", json={"card_id": card["card_id"], "known": False})
    assert r3.json()["box"] == 0

def test_multi_chat(client, sample_doc):
    r = client.post("/api/chat/multi", json={"question": "Where does photosynthesis happen?", "session_id": "test-session-1"})
    assert r.status_code == 200, r.text
    assert r.json()["documents_searched"] >= 1

def test_streaming(client, sample_doc, monkeypatch):
    def fake_stream(system, user):
        yield "Photo"
        yield "synthesis "
        yield "happens in chloroplasts."
    monkeypatch.setattr(main, "stream_model", fake_stream)
    r = client.post("/api/chat/stream", json={"doc_id": sample_doc["doc_id"], "question": "Where?", "session_id": "test-session-1"})
    assert r.status_code == 200
    assert "token" in r.text and "sources" in r.text
