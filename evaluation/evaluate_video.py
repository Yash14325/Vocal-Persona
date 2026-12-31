from common import cli, average, events


def evaluate(ref, runs, version):
    report = runs[0]
    v = report["visual_metrics"]
    rows = v.get("samples", [])
    matches = []
    for sample in ref.get("frames") or []:
        row = min(rows, key=lambda s: abs(sample["time"] - s["time"]), default=None)
        if row and abs(row["time"] - sample["time"]) <= 0.25:
            matches.append((sample, row))

    def metric(key, fn):
        return average(
            fn(a[key], b[key]) for a, b in matches if a.get(key) != None and b.get(key) != None
        )

    return {
        "matched_frames": len(matches),
        "orientation_accuracy": metric("facing", lambda a, b: int(a == b)),
        "visibility_accuracy": metric("visible", lambda a, b: int(a == b)),
        **{
            axis + "_mae_deg": metric(axis, lambda a, b: abs(a - b))
            for axis in ["yaw", "pitch", "roll"]
        },
        "landmark_coverage_pct": v.get("coverage_pct", v.get("visibility_pct")),
        "events": events(
            ref.get("events"),
            [
                dict(start=e["start_time"], end=e["end_time"], label=e["category"])
                for e in report["timeline"]
            ],
        ),
    }


if __name__ == "__main__":
    cli(evaluate)
