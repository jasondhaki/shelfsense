"""Demand learning (§4.5), ablation switches (§14) and the published evidence file."""

import statistics

import pytest
from fastapi.testclient import TestClient

from app import reports
from app.main import app
from app.sim import demand, engine, kpi
from app.sim.cli import load_config, run
from app.sim.state import STORE_B_MECHANISMS


def test_learned_mult_is_gamma_poisson_posterior():
    state = engine.new_sim(load_config(1, demand_daily_cv=0.5))  # k = 4
    sku = state.config.skus[0]
    assert demand.learned_mult(state, sku, 0) == 1.0  # nothing seen yet
    state.b.seen[sku.sku_id] = (0, 16, 6.0)
    assert demand.learned_mult(state, sku, 0) == pytest.approx((4 + 16) / (4 + 6))
    assert demand.learned_mult(state, sku, 1) == 1.0  # a new day starts from the prior


def test_learning_corrects_today_only():
    state = engine.new_sim(load_config(1))
    sku = state.config.skus[0]
    state.b.seen[sku.sku_id] = (0, 30, 10.0)
    m = demand.learned_mult(state, sku, 0)
    today, tomorrow = demand.lam_sum(state, sku, 12, 12), demand.lam_sum(state, sku, 24, 12)
    assert demand.outlook(state, sku, 12, 24) == pytest.approx(today * m + tomorrow)
    assert demand.outlook(state, sku, 12, 6) == pytest.approx(demand.lam_sum(state, sku, 12, 6) * m)


def test_learning_tracks_the_hidden_day_shock():
    """By closing time the learned multiplier is closer to the true one than the forecast's 1.0."""
    err_learned, err_plain = [], []
    for seed in range(1, 6):
        state = engine.new_sim(load_config(seed))
        for _ in range(21):
            state, _ = engine.step(state)
        for sku in state.config.skus:
            true = demand.day_shock(state, sku, 0)
            err_learned.append(abs(demand.learned_mult(state, sku, 0) - true))
            err_plain.append(abs(1 - true))
    assert statistics.mean(err_learned) < 0.7 * statistics.mean(err_plain)


def test_all_mechanisms_off_makes_the_stores_identical():
    cfg = load_config(3, disabled=frozenset(STORE_B_MECHANISMS))
    state, _ = run(cfg, scenario="demo")
    assert kpi.kpis(state)["waste_kg_a"] == kpi.kpis(state)["waste_kg_b"]
    assert state.a.sold == state.b.sold and state.a.revenue_usd == state.b.revenue_usd


def test_unknown_mechanism_rejected():
    with pytest.raises(ValueError, match="magic"):
        load_config(1, disabled=frozenset({"magic"}))


def test_evidence_file_matches_the_engine():
    """Stale after an engine or seed-data change? Run `python -m scripts.build_evidence`."""
    vals = [reports.week_report(s, "none")["kpis"]["waste_reduction_pct"] for s in range(1, 21)]
    published = next(a for a in reports.evidence().benchmark if a.id == "seeds_1_20")
    assert published.waste_reduction_pct == pytest.approx(statistics.mean(vals), abs=0.06)
    assert published.waste_reduction_min == pytest.approx(min(vals), abs=0.06)


def test_evidence_route():
    body = TestClient(app).get("/api/evidence").json()
    assert body["ablation"][0]["id"] == "full"
    assert {"half_response", "worst_case"} <= {a["id"] for a in body["sensitivity"]}
