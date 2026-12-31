from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Score = Annotated[float, Field(ge=0, le=100)]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=3000)]
Category = Literal[
    "content",
    "fluency",
    "vocal_delivery",
    "camera_facing",
    "body_language",
    "clarity",
    "time_management",
]


class Model(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid", validate_assignment=True)


class Media(Model):
    duration: float
    width: int
    height: int
    rotation: int
    fps: float
    video_index: int
    video_offset: float = 0
    audio_index: int | None


class Interval(Model):
    start: float
    end: float

    @model_validator(mode="after")
    def ordered(self):
        if not 0 <= self.start <= self.end:
            raise ValueError("Invalid interval")
        return self


class Word(Interval):
    word: str


class Segment(Interval):
    text: str


class Filler(Model):
    phrase: str
    kind: Literal["clear", "possible"]
    start: float | None
    end: float | None
    index: int
    length: int


class Window(Interval):
    wpm: float | None
    pitch_hz: float | None
    energy_dbfs: float


class Audio(Model):
    recording_duration: float | None = None
    articulation_wpm: float | None = None
    initial_silence: float | None = None
    final_silence: float | None = None
    internal_silence: float | None = None
    average_pause: float | None = None
    longest_pause: float | None = None
    pauses_per_minute: float | None = None
    fillers_per_minute: float | None = None
    speech_coverage_pct: Score | None = None
    pitch_range_st: float | None = None
    pitch_median_hz: float | None = None
    voiced_pct: Score | None = None
    word_count: int | None = None
    wpm: float | None = None
    speaking_duration: float | None = None
    silence_duration: float | None = None
    pause_count: int | None = None
    long_pause_count: int | None = None
    pause_ratio: float | None = None
    pauses: list[Interval] = []
    pitch_mean_hz: float | None = None
    pitch_sd_hz: float | None = None
    energy_dbfs: float | None = None
    loudness_sd_db: float | None = None
    clipping_pct: Score | None = None
    speech_detection: Literal["unavailable", "none", "limited", "detected"] = "unavailable"
    filler_count: int | None = None
    possible_filler_count: int | None = None
    fillers: list[Filler] = []
    repeated_words: list[str] | None = None
    rate_sd_wpm: float | None = None
    windows: list[Window] = []


class DirectionSample(Model):
    time: float
    yaw: float | None
    pitch: float | None
    roll: float | None
    facing: str | None
    visible: bool | None
    speed: float | None


class Visual(Model):
    coverage_pct: Score | None = None
    calibration: list[float] | None = None
    samples: list[DirectionSample] = []
    detection_pct: Score | None = None
    visibility_pct: Score | None = None
    multiple_faces_pct: Score | None = None
    low_light_pct: Score | None = None
    yaw_deg: float | None = None
    pitch_deg: float | None = None
    roll_deg: float | None = None
    camera_facing_pct: Score | None = None
    forward_seconds: float | None = None
    left_seconds: float | None = None
    right_seconds: float | None = None
    down_seconds: float | None = None
    up_seconds: float | None = None
    out_of_frame_seconds: float | None = None
    undetected_seconds: float | None = None
    centered_pct: Score | None = None
    rapid_movement_seconds: float | None = None
    landmark_motion_per_sec: float | None = None


class Posture(Model):
    visibility_pct: Score | None = None
    shoulder_tilt_deg: float | None = None
    head_offset_widths: float | None = None
    stability_pct: Score | None = None
    lean_left_seconds: float | None = None
    lean_right_seconds: float | None = None
    sway_seconds: float | None = None
    changes: int | None = None
    movement_per_sec: float | None = None


class Gesture(Model):
    visibility_pct: Score | None = None
    gestures_per_minute: float | None = None
    intensity_per_sec: float | None = None
    repetitive_bouts: int | None = None
    periods: list[Interval] | None = None


class Event(Model):
    start_time: float
    end_time: float
    category: str
    observation: str
    severity: Literal["info", "review"]
    evidence: str
    suggestion: str


class Ratings(Model):
    topic_relevance: Score | None
    introduction: Score
    structure: Score
    vocabulary: Score
    grammar: Score
    sentence_clarity: Score
    coherence: Score
    repetition: Score
    examples: Score
    conclusion: Score
    completeness: Score


class Correction(Model):
    original: Text
    revision: Text


class Content(Model):
    ratings: Ratings
    assessment: Text
    time_management: Text
    strengths: list[Text]
    weaknesses: list[Text]
    improvements: list[Text] = Field(min_length=1)
    practice_exercises: list[Text] = Field(min_length=1)
    corrections: list[Correction]
    opening: Text
    conclusion: Text
    improved_speech: Text


class Breakdown(Model):
    source: Literal["measurement", "language_review"] = "measurement"
    score: Score | None
    weight: Score
    effective_weight: Score
    evidence: str


class Agents(Model):
    visual_analysis: str
    body_language: str
    content_evaluation: str
    jam_evaluation: str


class Report(Model):
    session_type: Literal["jam", "audio", "video"] = "jam"
    score_scale: Literal["points_0_100"] = "points_0_100"
    scoring_version: str = "2.0"
    prompt_version: str = "coach-2"
    reliability: Literal["limited", "partial", "supported"] = "limited"
    model_config_used: dict[str, str | int | bool | None] = {}
    created_at: str = ""
    edited_transcript: str | None = None
    stage_seconds: dict[str, float] = {}
    topic: str | None
    duration: float
    target_duration: int
    media: Media | None
    overall_score: Score | None
    analysis_coverage: Score
    transcript: str
    transcript_segments: list[Segment]
    word_timestamps: list[Word]
    audio_metrics: Audio
    visual_metrics: Visual
    posture_metrics: Posture
    gesture_metrics: Gesture
    content_analysis: Content | None
    provider: Literal["nvidia", "ollama"] | None
    scores: dict[Category, Score | None]
    score_breakdown: dict[Category, Breakdown]
    timeline: list[Event]
    agent_results: Agents
    strengths: list[str]
    improvements: list[str]
    practice_exercises: list[str]
    improved_speech: str
    warnings: list[str]
    processing_time: float
