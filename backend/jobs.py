"""Bounded, single-process, owner-scoped jobs. No permanent recording store."""

import hashlib
import os
import secrets
import logging
from pathlib import Path
from dataclasses import dataclass, field
from tempfile import TemporaryDirectory
from threading import Event, Thread, Lock, Timer
from time import monotonic
from typing import Literal
from fastapi import APIRouter, Depends, Header, HTTPException, UploadFile, Form, Response, Request
from video_analysis import pipeline, media, vision
from video_analysis.runtime import using, Options, Mode, Cancelled
from video_analysis.schemas import Report

router = APIRouter()
ttl = max(30, int(os.getenv("JOB_TTL_SECONDS", "900")))
logger = logging.getLogger(__name__)


def owner(request: Request, authorization: str = Header("")) -> str:
    if not authorization.startswith("Bearer ") or not 39 <= len(authorization) <= 150:
        raise HTTPException(401, "A private browser key is required.")
    return hashlib.sha256(authorization[7:].encode()).hexdigest()


@dataclass
class Job:
    user: str
    state: str = "running"
    message: str = "Validating upload"
    frame: int | None = None
    total: int | None = None
    report: Report | None = None
    stopped: Event = field(default_factory=Event)
    since: float = field(default_factory=monotonic)
    times: dict = field(default_factory=dict)
    answers: dict = field(default_factory=dict)

    def update(self, name, frame=None, total=None):
        if self.stopped.is_set():
            raise Cancelled()
        if self.message != name:
            now = monotonic()
            self.times[self.message] = round(self.times.get(self.message, 0) + now - self.since, 3)
            self.since = now
        self.message, self.frame, self.total = name, frame, total


jobs: dict[str, Job] = {}
lock = Lock()


def expire(key):
    with lock:
        jobs.pop(key, None)


def worker(key: str, job: Job, folder: TemporaryDirectory, topic, target, options):
    try:
        with using(options):
            job.update("Validating media")
            report = pipeline.process(Path(folder.name) / "recording.bin", topic, target)
            job.update("Completed")
            report.stage_seconds = job.times
            job.report = report
            job.state = "completed"
    except Cancelled:
        job.state = "cancelled"
    except HTTPException as exc:
        job.message = str(exc.detail)
        job.state = "failed"
    except Exception as exc:
        logger.error("Analysis job failed (%s)", type(exc).__name__)
        job.message = "Processing failed. Check FFmpeg, models and the recording."
        job.state = "failed"
    finally:
        try:
            folder.cleanup()
        finally:
            if job.stopped.is_set():
                job.state, job.message, job.report = "cancelled", "Cancelled", None
            pipeline.slots.release()
            timer = Timer(ttl, expire, (key,))
            timer.daemon = True
            timer.start()


@router.post("/jobs", status_code=202)
def submit(
    file: UploadFile,
    session_type: Literal["audio", "jam", "video"] = Form("jam"),
    topic: str = Form("", max_length=300),
    target_duration: int = Form(60, ge=1, le=3600),
    mode: Mode = Form("balanced"),
    language: str = Form("en", pattern="^(auto|[a-z]{2,3})$"),
    calibrate: bool = Form(False),
    review: bool = Form(True),
    user: str = Depends(owner),
):
    extensions = (
        (".wav", ".webm", ".mp3", ".ogg", ".flac", ".m4a")
        if session_type == "audio"
        else (".mp4", ".mov", ".avi", ".webm", ".mkv")
    )
    if not (file.filename or "").lower().endswith(extensions):
        raise HTTPException(415, "Unsupported file extension.")
    if session_type == "audio" and file.size and file.size > 50 * 1024**2:
        raise HTTPException(413, "Audio exceeds 50 MiB.")
    with lock:
        if any(
            j.user == user and j.state == "running" for j in jobs.values()
        ) or not pipeline.slots.acquire(False):
            raise HTTPException(429, "An analysis is already running. Wait for it to finish.")
        key = secrets.token_urlsafe(24)
        job = jobs[key] = Job(user)
    folder = None
    try:
        folder = TemporaryDirectory(prefix="vocal-persona-job-")
        media.save_upload(file.file, Path(folder.name) / "recording.bin")
        options = Options(mode, language, calibrate, review, session_type, job.update)
        Thread(
            target=worker,
            args=(key, job, folder, topic.strip() or None, target_duration, options),
            daemon=True,
        ).start()
        return {"id": key}
    except BaseException:
        expire(key)
        pipeline.slots.release()
        if folder:
            folder.cleanup()
        raise


def lookup(key, user):
    with lock:
        job = jobs.get(key)
    if job is None or job.user != user:
        raise HTTPException(404, "Job expired or unavailable.")
    return job


@router.get("/jobs/{key}")
def status(key: str, response: Response, user: str = Depends(owner)):
    response.headers["Cache-Control"] = "no-store"
    j = lookup(key, user)
    return dict(
        state=j.state,
        message=j.message,
        frame=j.frame,
        total=j.total,
        report=j.report if j.state == "completed" else None,
    )


@router.delete("/jobs/{key}")
def cancel(key: str, user: str = Depends(owner)):
    j = lookup(key, user)
    j.stopped.set()
    if j.state != "running":
        expire(key)
    else:
        j.message = "Cancelling after the current operation"
    return {"cancelled": True}


@router.get("/quality/face.task")
def face_model():
    try:
        return Response(
            vision.model_data("face"),
            media_type="application/octet-stream",
            headers={"Cache-Control": "private, max-age=86400"},
        )
    except (ValueError, OSError):
        raise HTTPException(503, "Face model unavailable.") from None
