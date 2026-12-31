from threading import Event
from time import sleep
from fastapi.testclient import TestClient
from api import app
import jobs

client = TestClient(app)
auth = {"Authorization": "Bearer " + "a" * 40}


def test_jobs(monkeypatch):
    entered, release = Event(), Event()
    paths = []

    def process(path, *args):
        paths.append(path)
        entered.set()
        release.wait(3)
        jobs.pipeline.current().notify("Finished")

    monkeypatch.setattr(jobs.pipeline, "process", process)

    def post():
        return client.post(
            "/jobs", headers=auth, data={"session_type": "audio"}, files={"file": ("a.wav", b"sample")}
        )

    response = post()
    assert response.status_code == 202, response.text
    path = "/jobs/" + response.json()["id"]
    try:
        assert entered.wait(2)
        assert post().status_code == 429
        assert client.get(path).status_code == 401
        assert client.get(path, headers={"Authorization": "Bearer " + "b" * 40}).status_code == 404
        assert client.delete(path, headers=auth).status_code == 200
    finally:
        release.set()
    for _ in range(100):
        if not paths[0].parent.exists():
            break
        sleep(0.02)
    assert not paths[0].parent.exists()
    assert client.get(path, headers=auth).json()["state"] == "cancelled"
    jobs.expire(response.json()["id"])
    assert client.get(path, headers=auth).status_code == 404


def test_extension():
    response = client.post("/jobs", headers=auth, files={"file": ("wrong.exe", b"sample")})
    assert response.status_code == 415
