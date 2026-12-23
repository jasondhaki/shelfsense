"""Ablation, sensitivity and benchmark runs behind the Analytics "evidence" tables.

    uv run python -m scripts.build_evidence      # ~2 min, writes data/evidence.json

Rerun after any change to the engine or seed data; tests/test_evidence.py fails if it is stale.
Arms are fixed here, not tuned: every one that runs is published, good or bad."""

import json
import statistics
from concurrent.futures import ProcessPoolExecutor

from app.reports import EVIDENCE_FILE
from app.sim import kpi
from app.sim.cli import load_config, run

SEEDS = range(1, 21)
HELD_OUT = range(21, 61)  # checks the result; never used to choose parameters

ABLATION: dict[str, dict] = {
    "full": {},
    "no_ordering": {"disabled": frozenset({"ordering"})},
    "no_pricing": {"disabled": frozenset({"pricing"})},
    "no_boxes": {"disabled": frozenset({"boxes"})},
    "no_vision": {"disabled": frozenset({"vision"})},
    "no_learning": {"learn_demand": False},
}
SENSITIVITY: dict[str, dict] = {
    "half_response": {"true_elasticity_mult": 0.5},
    "strong_response": {"true_elasticity_mult": 1.5},
    "slow_boxes": {"bundle_base_rate_per_h": 0.5},
    "wild_demand": {"demand_daily_cv": 0.5},
    "all_borrowed": {"pull_forward_share": 1.0},
    "constant_elasticity": {"demand_model": "constant"},
    "worst_case": {
        "true_elasticity_mult": 0.5,
        "bundle_base_rate_per_h": 0.5,
        "demand_daily_cv": 0.5,
        "pull_forward_share": 1.0,
    },
}


def one(job: tuple[int, str, dict]) -> tuple[float, float]:
    seed, scenario, overrides = job
    k = kpi.kpis(run(load_config(seed, **overrides), scenario=scenario)[0])
    return k["waste_reduction_pct"], k["net_margin_recovered_usd"]


def arm(ex, name: str, seeds: range, scenario: str, overrides: dict) -> dict:
    res = list(ex.map(one, [(s, scenario, overrides) for s in seeds]))
    ok = [r for r, _ in res if r is not None]  # None: Store A wasted nothing
    out = {
        "id": name,
        "waste_reduction_pct": round(statistics.mean(ok), 1),
        "waste_reduction_sd": round(statistics.stdev(ok), 1),
        "waste_reduction_min": round(min(ok), 1),
        "margin_usd": round(statistics.mean(m for _, m in res), 0),
    }
    print(out)
    return out


def both(ex, name: str, overrides: dict) -> dict:
    """Disrupted (demo) week, plus the calm week's mean: some arms only look good in one."""
    calm = arm(ex, name, SEEDS, "none", overrides)["waste_reduction_pct"]
    return arm(ex, name, SEEDS, "demo", overrides) | {"calm_reduction_pct": calm}


def main() -> None:
    with ProcessPoolExecutor() as ex:
        data = {
            "seeds": f"{SEEDS[0]}-{SEEDS[-1]}",
            "ablation": [both(ex, n, o) for n, o in ABLATION.items()],
            "sensitivity": [both(ex, n, o) for n, o in SENSITIVITY.items()],
            "benchmark": [
                arm(ex, "seeds_1_20", SEEDS, "none", {}),
                arm(ex, "held_out_21_60", HELD_OUT, "none", {}),
            ],
        }
    EVIDENCE_FILE.write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
