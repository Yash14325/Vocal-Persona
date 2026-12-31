from fastapi.testclient import TestClient
from api import app
from agents import jam
from test_history import sample
import jobs
from rag.retriever import RAGRetriever


def test_ask(monkeypatch):
    monkeypatch.setenv("RAG_BACKEND", "keyword")
    key = "q" * 44
    report = sample()
    job = jobs.Job(jobs.hashlib.sha256(key.encode()).hexdigest(), state="completed", report=report)
    monkeypatch.setitem(jobs.jobs, "session", job)
    client = TestClient(app, headers={"Authorization": "Bearer " + key})
    monkeypatch.setattr(jam.config, "NVIDIA_API_KEY", "")
    calls = []

    def mock(*args):
        calls.append(True)
        return '{"advice":"Try a clear opening.","evidence_id":0}'

    monkeypatch.setattr(jam, "ollama", mock)
    payload = dict(source="job", key="session", question="Opening?")
    for _ in range(2):
        assert client.post("/coach", json=payload).json()["evidence"].startswith("Duration")
    assert len(calls) == 1
    monkeypatch.setattr(jam, "ollama", lambda *a: '{"advice":"You used 123 fillers","evidence_id":0}')
    assert client.post("/coach", json=dict(payload, question="Fillers?")).status_code == 503
    assert report.transcript == "private text"


def test_guidance(monkeypatch):
    monkeypatch.setenv("RAG_BACKEND", "keyword")
    docs = RAGRetriever().retrieve("filler reduction", category_filter="jam")
    assert docs[0]["id"] == "jam_fillers" and docs[0]["source"]
    assert jam.unsupported("You paused for 123 seconds", "duration 12")


def test_edited_review_is_transient(monkeypatch):
    key = "u" * 44
    report = sample()
    original = report.model_dump_json()
    job = jobs.Job(jobs.hashlib.sha256(key.encode()).hexdigest(), state="completed", report=report)
    monkeypatch.setitem(jobs.jobs, "original", job)
    calls = []

    def evaluate(self, state):
        calls.append(state["transcript"])
        return {"assessment": "Qualitative review"}, "ollama"

    monkeypatch.setattr(jam.ContentEvaluationAgent, "evaluate", evaluate)
    edit = "I have corrected this sample by writing a new sentence here."
    response = TestClient(app).post(
        "/coach",
        headers={"Authorization": "Bearer " + key},
        json=dict(source="job", key="original", edit=edit),
    )
    assert response.json()["edited_transcript"] == edit and calls == [edit]
    assert original == report.model_dump_json()
