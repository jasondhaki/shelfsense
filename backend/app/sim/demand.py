"""Demand: expected λ (the forecast), price response, realised demand with CRN (§4)."""

import math

from app.sim import rng
from app.sim.state import SimState, SkuConfig


def storm_active(state: SimState, tick: int) -> bool:
    s = state.storm_start
    return s is not None and s <= tick < s + state.config.rain_duration_h


def traffic(state: SimState, tick: int) -> float:
    """Known traffic multiplier for any (current or future) hour."""
    cfg = state.config
    if storm_active(state, tick):
        return cfg.traffic_rain_mult
    day = tick // 24
    p = cfg.p_heavy_rain[day] if day < len(cfg.p_heavy_rain) else 0.0
    return 1 - 0.22 * p


def lam(state: SimState, sku: SkuConfig, tick: int) -> float:
    cfg = state.config
    dow = (cfg.start_dow + tick // 24) % 7
    return (
        sku.base_daily_units
        * cfg.dow_weight[sku.category][dow]
        * cfg.hour_share[sku.category][tick % 24]
        * traffic(state, tick)
    )


def lam_sum(state: SimState, sku: SkuConfig, start: int, hours: int) -> float:
    return sum(lam(state, sku, h) for h in range(start, start + max(0, hours)))


def observe(state: SimState, store, sku: SkuConfig, tick: int, sold: int, price: float) -> None:
    """Record one open hour of the store's own sales against its forecast (§4.5). Call only for
    hours that ended with stock left: a sell-out hides the real demand."""
    day, s, e = store.seen.get(sku.sku_id, (-1, 0.0, 0.0))
    if day != tick // 24:
        s = e = 0.0
    cfg = state.config
    e += lam(state, sku, tick) * price_mult(price, sku, cfg.max_demand_mult, cfg.demand_model)
    store.seen[sku.sku_id] = (tick // 24, s + sold, e)


def learned_mult(state: SimState, sku: SkuConfig, day: int) -> float:
    """Posterior mean of the day's demand multiplier given Store B's sales so far (§4.5):
    Gamma(k, k) prior with k = 1/CV², Poisson sales → (k + sold) / (k + expected)."""
    cfg = state.config
    seen = state.b.seen.get(sku.sku_id)
    if not cfg.learn_demand or cfg.demand_daily_cv <= 0 or seen is None or seen[0] != day:
        return 1.0
    k = 1 / cfg.demand_daily_cv**2
    return (k + seen[1]) / (k + seen[2])


def outlook(state: SimState, sku: SkuConfig, start: int, hours: int) -> float:
    """Store B's expected base-price sales: λ, with the rest of `start`'s day corrected by what
    sold so far. Later days keep the plain forecast (day shocks are independent)."""
    today = min(max(0, hours), 24 - start % 24)
    return lam_sum(state, sku, start, today) * learned_mult(state, sku, start // 24) + lam_sum(
        state, sku, start + today, hours - today
    )


def v_forecast(state: SimState, sku: SkuConfig, tick: int, rsl: float) -> float:
    """Average expected sales over the wall-clock risk horizon H = ceil(RSL)."""
    h = math.ceil(rsl)
    return outlook(state, sku, tick, h) / h if h > 0 else 0.0


def price_mult(
    price: float, sku: SkuConfig, max_mult: float, model: str = "linear", eps_mult: float = 1.0
) -> float:
    r = price / sku.base_price_usd
    eps = sku.elasticity * eps_mult
    m = r**eps if model == "constant" else 1 + eps * (r - 1)
    return min(max(m, 0.0), max_mult)


def true_mult(state: SimState, sku: SkuConfig, price: float) -> float:
    """How shoppers really respond to the price (Store B assumes true_elasticity_mult = 1)."""
    cfg = state.config
    return price_mult(price, sku, cfg.max_demand_mult, cfg.demand_model, cfg.true_elasticity_mult)


def realised(state: SimState, store, sku: SkuConfig, tick: int, price: float) -> int:
    """This hour's demand, less what earlier markdowns already pulled forward."""
    base = lam(state, sku, tick) * day_shock(state, sku, tick)
    debt = store.pull_debt.get(sku.sku_id, 0.0)
    repay = min(debt, base * state.config.pull_forward_repay_max)
    store.pull_debt[sku.sku_id] = debt - repay
    mean = max(0.0, base * true_mult(state, sku, price) - repay)
    return rng.poisson_inv_cdf(_u(state, sku, tick), mean)


def borrow(state: SimState, store, sku: SkuConfig, sold: int, price: float) -> None:
    """Pull-forward: a share of the units sold only because of the markdown is borrowed from
    later hours (shoppers stock up, then buy less). Units nobody could buy borrow nothing."""
    m = true_mult(state, sku, price)
    if sold and m > 1:
        store.pull_debt[sku.sku_id] += state.config.pull_forward_share * sold * (m - 1) / m


def _u(state: SimState, sku: SkuConfig, tick: int) -> float:
    return rng.uniform(state.config.seed, "demand", state.config.sku_index[sku.sku_id], tick)


def day_shock(state: SimState, sku: SkuConfig, tick: int) -> float:
    """Unforecastable day-level demand multiplier (mean 1). Shared by both stores (CRN);
    neither store's forecast λ sees it — this is the forecast error."""
    cfg = state.config
    return rng.gamma_mean1(
        cfg.demand_daily_cv, cfg.seed, "demand_shock", cfg.sku_index[sku.sku_id], tick // 24
    )
