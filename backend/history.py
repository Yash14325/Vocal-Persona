"""Opt-in local history. Accept only reports produced by this server for this owner."""

from contextlib import closing, contextmanager
from pathlib import Path
from uuid import uuid4
import sqlite3, json, os
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from jobs import owner, lookup
from video_analysis.schemas import Report

database = Path(os.getenv("SESSION_DB") or Path(__file__).parent / "private" / "sessions.sqlite3")
router = APIRouter(prefix="/sessions")


def local(request: Request, response: Response, user: str = Depends(owner)):
    if not request.client or request.client.host not in {"127.0.0.1", "::1", "testclient"}:
        raise HTTPException(403, "History requires a local server.")
    response.headers["Cache-Control"] = "no-store"
    return user


@contextmanager
def storage():
    database.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    with closing(sqlite3.connect(database, timeout=5)) as db, db:
        db.execute("PRAGMA secure_delete=ON")
        db.execute("""CREATE TABLE IF NOT EXISTS sessions(
           id TEXT PRIMARY KEY, user TEXT NOT NULL, job TEXT NOT NULL,
           summary TEXT NOT NULL, report TEXT NOT NULL, UNIQUE(user,job))""")
        yield db


class Save(BaseModel):
    job: str = Field(max_length=100)
    transcripts: bool = False
    day: int | None = Field(None, ge=1, le=7)


def without_text(r: Report):
    report = r.model_copy(deep=True)
    report.transcript = ""
    report.transcript_segments = []
    report.word_timestamps = []
    report.audio_metrics.repeated_words = None
    report.audio_metrics.fillers = []
    report.edited_transcript = None
    report.content_analysis = None
    report.agent_results.content_evaluation = "Text review omitted by privacy preference."
    report.agent_results.jam_evaluation = f"Recorded {r.duration:g}s."
    report.strengths = []
    report.improvements = []
    report.practice_exercises = []
    report.improved_speech = ""
    report.warnings.append("Transcript and text coaching were excluded from history.")
    return report


def summary(r, key, day):
    a = r.audio_metrics
    return dict(
        id=key,
        day=day,
        created=r.created_at,
        kind=r.session_type,
        topic=r.topic,
        duration=r.duration,
        target=r.target_duration,
        version=r.scoring_version,
        config=r.model_config_used,
        scores=r.scores,
        score=r.overall_score,
        coverage=r.analysis_coverage,
        speaking=a.speaking_duration,
        pace=a.wpm,
        fillers=a.fillers_per_minute,
        pause=a.average_pause,
        facing=r.visual_metrics.camera_facing_pct,
        content=r.scores.get("content"),
        weights={k: v.weight for k, v in r.score_breakdown.items()},
        provider=r.provider,
        prompt=r.prompt_version,
    )


@router.post("")
def save(data: Save, user: str = Depends(local)):
    report = lookup(data.job, user).report
    if not report:
        raise HTTPException(409, "Wait for a completed report.")
    stored = report if data.transcripts else without_text(report)
    key = uuid4().hex
    brief = summary(stored, key, data.day)
    with storage() as db:
        db.execute(
            "INSERT OR IGNORE INTO sessions VALUES (?,?,?,?,?)",
            (key, user, data.job, json.dumps(brief), stored.model_dump_json()),
        )
        return json.loads(
            db.execute(
                "SELECT summary FROM sessions WHERE user=? AND job=?", (user, data.job)
            ).fetchone()[0]
        )


@router.get("")
def listing(user: str = Depends(local)):
    with storage() as db:
        return [
            json.loads(row[0])
            for row in db.execute(
                "SELECT summary FROM sessions WHERE user=? ORDER BY rowid DESC", (user,)
            )
        ]


@router.get("/{key}", response_model=Report)
def detail(key: str, user: str = Depends(local)):
    with storage() as db:
        row = db.execute("SELECT report FROM sessions WHERE user=? AND id=?", (user, key)).fetchone()
    if not row:
        raise HTTPException(404, "Session unavailable.")
    return Report.model_validate_json(row[0])


@router.delete("/{key}")
def remove(key: str, user: str = Depends(local)):
    with storage() as db:
        if not db.execute("DELETE FROM sessions WHERE user=? AND id=?", (user, key)).rowcount:
            raise HTTPException(404, "Session unavailable.")
    return {"deleted": True}


@router.delete("")
def clear(confirm: bool = False, user: str = Depends(local)):
    if not confirm:
        raise HTTPException(400, "Confirm deletion.")
    with storage() as db:
        count = db.execute("DELETE FROM sessions WHERE user=?", (user,)).rowcount
    return {"deleted": count}
