from common import cli, events, error
import re


def rate(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        next_row = [i]
        for j, y in enumerate(b, 1):
            next_row.append(min(next_row[-1] + 1, row[j] + 1, row[j - 1] + (x != y)))
        row = next_row
    return row[-1] / len(a) if a else None


def evaluate(ref, runs, version):
    report = runs[0]
    audio = report["audio_metrics"]
    clean = lambda text: " ".join(re.findall(r"\w+", text.casefold()))
    a, b = clean(ref.get("transcript") or ""), clean(report["transcript"])
    result = dict(
        wer=rate(a.split(), b.split()),
        cer=rate(a, b),
        wpm_absolute_error=error(audio["wpm"], ref.get("wpm")),
        pauses=events(ref.get("pauses"), audio["pauses"]),
    )
    for kind in ["clear", "possible"]:
        observed = [dict(f, label=f["phrase"]) for f in audio["fillers"] if f["kind"] == kind]
        result[kind] = (
            events(ref.get(kind), observed) if all(f["start"] is not None for f in observed) else None
        )
    return result


if __name__ == "__main__":
    cli(evaluate)
