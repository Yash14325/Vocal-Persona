export type Limits = {
  minimum: number;
  maximum: number;
  max_bytes: number;
  local_only: boolean;
};
type Numeric = Record<string, number | null>;
type Note = {
  start_time: number;
  end_time: number;
  category: string;
  observation: string;
  suggestion: string;
  evidence: string;
  severity: string;
};
export type JamReport = {
  created_at: string;
  session_type: Kind;
  scoring_version: string;
  reliability: string;
  model_config_used: Record<string, unknown>;
  edited_transcript: string | null;
  transcript_segments: { start: number; end: number; text: string }[];
  word_timestamps: { word: string; start: number; end: number }[];
  duration: number;
  target_duration: number;
  topic: string | null;
  overall_score: number | null;
  analysis_coverage: number;
  transcript: string;
  provider: string | null;
  audio_metrics: {
    energy_dbfs: number | null;
    voiced_pct: number | null;
    pauses_per_minute: number | null;
    articulation_wpm: number | null;
    initial_silence: number | null;
    final_silence: number | null;
    pause_ratio: number | null;
    average_pause: number | null;
    longest_pause: number | null;
    pitch_range_st: number | null;
    fillers_per_minute: number | null;
    speech_coverage_pct: number | null;
    pauses: { start: number; end: number }[];
    speaking_duration: number | null;
    silence_duration: number | null;
    wpm: number | null;
    word_count: number | null;
    pause_count: number | null;
    long_pause_count: number | null;
    pitch_sd_hz: number | null;
    loudness_sd_db: number | null;
    clipping_pct: number | null;
    speech_detection: string;
    repeated_words: string[] | null;
    filler_count: number | null;
    possible_filler_count: number | null;
    fillers: {
      phrase: string;
      index: number;
      length: number;
      kind: string;
      start: number | null;
    }[];
    windows: {
      start: number;
      end: number;
      wpm: number | null;
      pitch_hz: number | null;
      energy_dbfs: number;
    }[];
  };
  visual_metrics: {
    rapid_movement_seconds: number | null;
    samples: {
      time: number;
      yaw: number | null;
      pitch: number | null;
      roll: number | null;
      speed: number | null;
    }[];
    detection_pct: number | null;
    visibility_pct: number | null;
    camera_facing_pct: number | null;
    coverage_pct: number | null;
    centered_pct: number | null;
    out_of_frame_seconds: number | null;
    undetected_seconds: number | null;
    forward_seconds: number | null;
    left_seconds: number | null;
    right_seconds: number | null;
    up_seconds: number | null;
    down_seconds: number | null;
  };
  posture_metrics: Numeric;
  gesture_metrics: {
    visibility_pct: number | null;
    gestures_per_minute: number | null;
    intensity_per_sec: number | null;
    repetitive_bouts: number | null;
  };
  scores: Numeric;
  score_breakdown: Record<
    string,
    {
      source: string;
      score: number | null;
      weight: number;
      effective_weight: number;
      evidence: string;
    }
  >;
  content_analysis: null | {
    ratings: Numeric;
    assessment: string;
    improved_speech: string;
    opening: string;
    conclusion: string;
    weaknesses: string[];
    corrections: { original: string; revision: string }[];
  };
  timeline: Note[];
  agent_results: Record<string, string>;
  strengths: string[];
  improvements: string[];
  practice_exercises: string[];
  improved_speech: string;
  processing_time: number;
  stage_seconds?: Record<string, number>;
  warnings: string[];
};
export type Kind = "jam" | "audio" | "video";
export type Mode = "fast" | "balanced" | "accuracy";
export type Options = {
  mode: Mode;
  review: boolean;
  calibrate: boolean;
  language: string;
};
export type Launch = {
  kind: Kind;
  topic?: string;
  seconds?: number;
  day?: number;
};
export type Job = {
  state: string;
  message: string;
  frame?: number;
  total?: number;
  report?: JamReport;
};
export type Source = { source: "job" | "history"; key: string };
