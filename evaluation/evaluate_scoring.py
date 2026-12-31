from common import average, cli, error


def evaluate(ref, runs, version):
    r = runs[0]
    diffs = {
        name: error(r["scores"].get(name), value) for name, value in (ref.get("scores") or {}).items()
    }
    repeat = [error(r["overall_score"], other["overall_score"]) for other in runs[1:]]
    return {
        "overall_absolute_error": error(r["overall_score"], ref.get("overall_score")),
        "skill_mae": average(x for x in diffs.values() if x is not None),
        "absolute_errors": diffs,
        "repeat_mae": average(x for x in repeat if x is not None),
        "missing_weight_errors": sum(
            v["score"] is None and v["effective_weight"] != 0 for v in r["score_breakdown"].values()
        ),
        "missing_preserved": average(
            int(k in r["scores"] and r["scores"][k] is None) for k in ref.get("unavailable") or []
        ),
    }


if __name__ == "__main__":
    cli(evaluate)
