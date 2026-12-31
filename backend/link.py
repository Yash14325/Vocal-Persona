# backend/pipeline.py

from video_analysis.audio import analyze
from pathlib import Path
import soundfile as sf
from speech_features import analyze_speech
from agent import run_agents


def run_pipeline(audio_file: str):
    from rag.rag_pipeline import rag_enhanced_report

    warnings = []
    metrics, transcript, segments, words = analyze(
        Path(audio_file), sf.info(audio_file).duration, warnings
    )
    results, score, label, wpm, _ = analyze_speech(audio_file, metrics.word_count or 0, metrics)
    pipeline_state = {
        "transcript": transcript,
        "audio_features": {
            "delivery_index": score,
            "speech_rate": results.get("speech_rate", round(wpm)),
            "pitch_variance": results.get("Pitch Variance"),
            "pause_ratio": results.get("pause_ratio"),
            "energy_level": results.get("energy_level"),
        },
    }

    # STEP 4: Agents
    agent_results = run_agents(pipeline_state) if transcript else {}

    # STEP 5: Final report (RAG + LLM)
    final_report = rag_enhanced_report(agent_results) if transcript else "No usable transcript."

    return {
        "transcript": transcript,
        "speech_metrics": results,
        "audio_metrics": metrics.model_dump(),
        "warnings": warnings,
        "transcript_segments": segments,
        "word_timestamps": words,
        "confidence_score": score,
        "score_scale": "points_0_100",
        "confidence_label": label,
        "agent_results": agent_results,
        "final_report": final_report,
    }
