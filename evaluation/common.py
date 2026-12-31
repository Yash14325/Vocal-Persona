import argparse
import json
from pathlib import Path
from statistics import mean


def average(xs):
    xs = list(xs)
    return mean(xs) if xs else None


def error(a, b):
    return abs(a - b) if a is not None and b is not None else None


def events(expected, actual, tolerance=0.5):
    """Greedy closest one-to-one match by start, respecting optional event label."""
    if expected is None:
        return None
    pairs = sorted(
        (abs(a["start"] - b["start"]), i, j)
        for i, a in enumerate(expected)
        for j, b in enumerate(actual)
        if not a.get("label") or a["label"] == b.get("label")
    )
    matched = set()
    used = set()
    offsets = []
    durations = []
    for gap, i, j in pairs:
        if gap > tolerance or i in matched or j in used:
            continue
        matched.add(i)
        used.add(j)
        offsets.append(gap)
        a, b = expected[i], actual[j]
        if a.get("end") is not None and b.get("end") is not None:
            durations.append(abs((a["end"] - a["start"]) - (b["end"] - b["start"])))
    tp = len(matched)
    return dict(
        precision=tp / len(actual) if actual else None,
        recall=tp / len(expected) if expected else None,
        f1=2 * tp / (len(expected) + len(actual)) if expected or actual else None,
        onset_mae_s=average(offsets),
        duration_mae_s=average(durations),
        matches=tp,
        reference=len(expected),
        predicted=len(actual),
    )


def cli(evaluate):
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--split", choices=["tuning", "evaluation"], default="evaluation")
    args = parser.parse_args()
    groups = {}
    seen = {}
    for entry in json.loads(args.manifest.read_text(encoding="utf8")):
        if entry["consent"] is not True:
            raise ValueError("Consent required")
        if entry["split"] not in {"tuning", "evaluation"}:
            raise ValueError("Specify tuning or evaluation")
        for key in ("speaker_id", "recording_id"):
            if not entry[key]:
                raise ValueError("Missing pseudonymous ID")
            item = (key, entry[key])
            if seen.setdefault(item, entry["split"]) != entry["split"]:
                raise ValueError("Split leakage")
        if entry["split"] != args.split:
            continue
        read = lambda f: json.loads((args.manifest.parent / f).read_text(encoding="utf8"))
        ref = read(entry["annotation"])
        for version, files in entry["reports"].items():
            reports = [read(f) for f in files]
            metrics = evaluate(ref, reports, version)
            groups.setdefault(version, []).append({"id": entry["recording_id"], "metrics": metrics})

    def numbers(data, prefix=""):
        for k, v in data.items():
            if isinstance(v, dict):
                yield from numbers(v, prefix + k + ".")
            elif isinstance(v, (float, int)):
                yield prefix + k, float(v)

    for name, items in groups.items():
        cols = {}
        for item in items:
            for k, v in numbers(item["metrics"]):
                cols.setdefault(k, []).append(v)
        groups[name] = {"sessions": items, "macro_mean": {k: average(v) for k, v in cols.items()}}
    print(json.dumps(groups, indent=2, allow_nan=False))
