from common import average, cli


def evaluate(ref, runs, version):
    # Human raters label atomic claims independently of score agreement.
    rows = (ref.get("feedback") or {}).get(version, [])
    rates = {
        k: average(int(x[k]) for x in rows if isinstance(x.get(k), bool))
        for k in ["supported", "relevant", "actionable", "consistent"]
    }
    return dict(
        **rates,
        claims=len(rows),
        unsupported_rate=1 - rates["supported"] if rates["supported"] is not None else None,
    )


if __name__ == "__main__":
    cli(evaluate)
