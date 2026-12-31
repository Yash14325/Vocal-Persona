from fastapi.testclient import TestClient
from api import app
import jobs, history
from video_analysis.schemas import Report


def sample():
    return Report.model_validate(
        dict(
            topic="Test",
            duration=10,
            target_duration=60,
            media=None,
            overall_score=None,
            analysis_coverage=0,
            transcript="private text",
            transcript_segments=[],
            word_timestamps=[],
            audio_metrics={"repeated_words": ["private"]},
            visual_metrics={},
            posture_metrics={},
            gesture_metrics={},
            content_analysis=None,
            provider=None,
            scores={},
            score_breakdown={},
            timeline=[],
            agent_results=dict(
                visual_analysis="",
                body_language="",
                content_evaluation="private",
                jam_evaluation="private",
            ),
            strengths=["private"],
            improvements=[],
            practice_exercises=[],
            improved_speech="private",
            warnings=[],
            processing_time=2,
        )
    )


def test_storage(tmp_path, monkeypatch):
    monkeypatch.setattr(history, "database", tmp_path / "data.sqlite3")
    user = "a" * 50
    job = jobs.Job(jobs.hashlib.sha256(user.encode()).hexdigest(), state="completed", report=sample())
    monkeypatch.setitem(jobs.jobs, "owned", job)
    a = TestClient(app, headers={"Authorization": "Bearer " + user})
    b = TestClient(app, headers={"Authorization": "Bearer " + "b" * 50})
    assert b.post("/sessions", json={"job": "owned"}).status_code == 404
    path = "/sessions/" + a.post("/sessions", json={"job": "owned"}).json()["id"]
    assert "private" not in a.get(path).text
    assert a.get(path).headers["cache-control"] == "no-store"
    assert b.get("/sessions").json() == []
    assert b.delete(path).status_code == b.get(path).status_code == 404
    assert a.delete(path).status_code == 200
    a.post("/sessions", json={"job": "owned", "transcripts": True})
    assert len(a.get("/sessions").json()) == 1
    assert "private" in a.get("/sessions/" + a.get("/sessions").json()[0]["id"]).text
    assert a.delete("/sessions").status_code == 400
    assert a.delete("/sessions?confirm=true").json()["deleted"] == 1
    assert a.get("/sessions").json() == []
