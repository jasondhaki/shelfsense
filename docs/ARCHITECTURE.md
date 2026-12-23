# Architecture — ShelfSense (FoodSphere AI domain)

## 1. System at a glance

```
┌──────────────────────────── Browser (React + Vite) ────────────────────────────┐
│ Zone A Telemetry/Controls │ Zone B Smart-Cam │ Zone C ESL Matrix │ Zone E Log   │
│                           │                  │ Zone D PO / Bundles              │
│                 Zustand store  ◄── WebSocket /ws/sim (tick snapshots + logs)    │
│                                ──► REST /api/* (controls, events, vision scan)  │
└────────────────────────────────────────┬───────────────────────────────────────┘
                                         │
┌──────────────────────────── FastAPI backend ────────────────────────────────────┐
│ api/ (REST + WS)                                                                 │
│   └── SimController (asyncio loop: play / pause / fast-forward / reset)          │
│          └── Orchestrator ── runs agents in a fixed order each tick              │
│                 ├── DemandAgent        ─┐                                         │
│                 ├── PricingAgent        │  pure functions from app/sim/           │
│                 ├── ProcurementAgent    │  (deterministic math)                   │
│                 ├── BundlingAgent      ─┘                                         │
│                 ├── VisionAgent  ──► services/gemini.py  (or cached fixture)      │
│                 └── RagKnowledgeAgent ──► rag/retriever.py (vector or BM25)       │
│          └── AgentBus (collects LogEntry objects → streamed to Zone E)           │
│ services/: noaa.py, openfoodfacts.py, gemini.py (all with offline fallback)      │
│ data/seed/*.json  data/rag/  data/fixtures/vision/                               │
└──────────────────────────────────────────────────────────────────────────────────┘
```

**Key idea:** "agents" are thin wrappers. The real decisions come from pure, unit-tested functions in `app/sim/`. An agent = (call the pure function) + (emit a log entry explaining it) + (optionally ask the RAG agent for a citation). This keeps the demo deterministic while still looking and reading like a multi-agent system.

## 2. Repository layout

```
shelfsense/
├── CLAUDE.md
├── .env.example
├── docs/
│   ├── PRODUCT_PLAN.md          # original blueprint (copy of the master plan)
│   ├── ARCHITECTURE.md
│   ├── SIMULATION_ENGINE.md
│   ├── BACKEND.md
│   ├── FRONTEND.md
│   ├── DATA_SOURCES.md
│   ├── AI_PIPELINE.md
│   └── IMPLEMENTATION_PLAN.md
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py              # FastAPI app factory, CORS, router mount
│   │   ├── config.py            # pydantic-settings, reads .env
│   │   ├── models/              # Pydantic API/WS contracts
│   │   ├── api/                 # routes_sim.py, routes_vision.py, routes_meta.py, ws.py
│   │   ├── sim/                 # PURE engine — no I/O
│   │   │   ├── state.py         # dataclasses: SimState, StoreState, Batch, SkuConfig…
│   │   │   ├── rng.py           # seeded RNG, common random numbers
│   │   │   ├── shelf_life.py    # RSL / effective-age model
│   │   │   ├── demand.py        # hourly forecast + realised demand
│   │   │   ├── pricing.py       # velocity gap + elasticity discount
│   │   │   ├── procurement.py   # order throttling + Store A static reorder
│   │   │   ├── bundling.py      # flash surplus bundles
│   │   │   ├── events.py        # rainstorm, cold-chain delay, vision override
│   │   │   ├── kpi.py           # waste %, kg diverted, margin recovered
│   │   │   ├── engine.py        # step(state, events) -> (state, logs)
│   │   │   └── cli.py           # headless runner
│   │   ├── agents/              # bus.py, orchestrator.py, *_agent.py
│   │   ├── services/            # gemini.py, noaa.py, openfoodfacts.py
│   │   ├── rag/                 # build_index.py, retriever.py
│   │   └── controller.py        # SimController (asyncio loop, owns SimState)
│   ├── data/
│   │   ├── seed/                # skus.json, foodkeeper.json, sales_profile.json, faostat.json, weather_snapshot.json
│   │   ├── rag/                 # corpus/*.md, index.npz, bm25.json
│   │   └── fixtures/vision/     # frame1.json … frame3.json (cached Gemini outputs)
│   ├── scripts/                 # build_seed_*.py — offline data prep, run manually
│   └── tests/
└── frontend/
    ├── index.html
    ├── vite.config.ts
    ├── tailwind.config.ts
    └── src/
        ├── main.tsx, App.tsx
        ├── zones/               # TelemetryBar, SmartCamInspector, EslMatrix, ExecutionModules, AgentLog
        ├── components/          # KpiCard, EslCard, FormulaDrawer, BoundingBoxCanvas, ArchitectureModal…
        ├── store/simStore.ts    # Zustand
        ├── lib/                 # ws.ts, api.ts, format.ts
        ├── types/contracts.ts   # mirrors backend/app/models
        └── assets/frames/       # preset CCTV images
```

## 3. Runtime flow

### 3.1 Tick loop
`SimController` owns one `SimState`. On `play`, an asyncio task calls `orchestrator.step()` every `1 / speed` seconds:
- `1x` → 1 tick per second (1 sim hour / s).
- `fast_forward` → ~24 ticks/s until tick 168 or pause.
- Each step returns `(new_state, log_entries)`. The controller broadcasts a `tick` WS message containing a **compact snapshot** (KPIs, per-SKU ESL view, PO table, bundles, chart point) plus new log entries.

User actions (events, vision results) are **queued** and applied at the start of the next tick, so they are recorded in the event timeline and replayable.

### 3.2 Event timeline & replay
Every applied event is stored as `{tick, type, payload}` in `state.event_log`. `POST /api/sim/reset` with `replay=true` re-runs the same seed + timeline — useful for testing and for "show me that again" in a demo.

### 3.3 Vision scan
`POST /api/vision/scan` → VisionAgent:
1. Preset frame + `VISION_MODE=cached` (default) → load fixture JSON.
2. Preset or custom image + `VISION_MODE=live` and key present → call Gemini; on error/timeout fall back to fixture (preset) or return a clear error (custom).
3. Map `visual_quality_score` + defects → `alpha_vision` (AI_PIPELINE §3).
4. RAG agent fetches FoodKeeper rules for the SKU → citation in log.
5. Queue a `vision_override` event for the target SKU's newest batch. The response returns the detections + RSL before/after so Zone B can render immediately.

## 4. Data flow per source
| Source | Fetched when | Stored as | Used by |
|---|---|---|---|
| USDA FoodKeeper | offline script | `data/seed/foodkeeper.json` + RAG corpus | `shelf_life.py`, RAG |
| Open Food Facts | offline script (live optional) | merged into `skus.json` | ESL badges, RAG |
| Kaggle (Favorita) | offline script | `data/seed/sales_profile.json` (aggregates only) | `demand.py` |
| NOAA api.weather.gov | on startup + every N min (optional) | in memory; fallback `weather_snapshot.json` | `events.py`, header widget |
| FAOSTAT / FAO FLW DB | offline script | `data/seed/faostat.json` | Store A calibration, kg/CO₂e KPI |

Details in `DATA_SOURCES.md`.

## 5. Deployment (free tier)
- **Frontend:** Vercel, `VITE_API_URL` and `VITE_WS_URL` env vars.
- **Backend:** Render free web service (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`). Free instances sleep when idle → the frontend shows a "waking server…" state and retries the WS connection.
- **Single-user assumption:** one shared SimState per process is fine for a demo. If two people open it they share the simulation. (Optional later: per-session state keyed by a client id.)

## 6. Decisions log
Add one line per decision: date — decision — reason.

- 2026-11-15 — Python backend owns the simulation; frontend is a view. — Keeps agents, RAG and vision in one language; engine testable with pytest.
- 2026-11-15 — Agents are deterministic wrappers over pure functions; LLM only for vision extraction and explanation text. — Reproducible demo, no hallucinated prices.
- 2026-11-15 — RSL uses an effective-age model instead of the blueprint's single formula. — Blueprint formula makes spoilage time independent of α (see SIMULATION_ENGINE §0).
- 2026-11-15 — Common random numbers for Store A/B demand. — Fair comparison; differences come from policy, not luck.
- 2026-11-15 — Local `.npz` vector index + BM25 fallback instead of a hosted vector DB. — Corpus is small (<500 chunks); free; fits Render's 512 MB RAM.
- 2026-11-15 — Kaggle raw data is not committed; only derived aggregates. — Competition-data licence terms.
- 2026-11-15 — Frontend pinned to React 18 + Tailwind v3 (Vite template now defaults to React 19 / Tailwind v4). — Matches the stack in CLAUDE.md; v3 keeps tokens in `tailwind.config.ts` as FRONTEND §2 describes.
- 2026-11-15 — Lint with `oxlint` (ships with the current Vite template) instead of ESLint. — Zero-config, fast; `npm run lint` contract unchanged.
- 2026-11-15 — Vite proxy targets `127.0.0.1:8000`, not `localhost`. — On Windows `localhost` resolves to `::1`, which other local services (e.g. Docker) may hold.
- 2026-11-16 — With several batches, V_forecast uses the horizon `ceil(RSL_known)` of the batch that sets V_target. — §5.1 gives one horizon but a FEFO max over batches; the binding batch is the one whose risk we're pricing.
- 2026-11-16 — Seed-file loading lives in `app/sim/cli.py`; the engine modules stay I/O-free. — Keeps rule 3 while giving the CLI and the controller one loader.
- 2026-11-16 — `step()` mutates and returns the state it is given. — Copying the full state each tick buys nothing; determinism comes from the keyed RNG + fixed order, and replay rebuilds from seed.
- 2026-11-16 — Bundling logs use the `PRICING_AGENT` tag. — No bundling tag exists in the fixed tag list; last-mile clearance is a pricing action.
- 2026-11-16 — Store B PO "carryover" is clamped at ≥ 0; a mid-day recompute (rainstorm) uses expected sales for the rest of today, from the current hour. — §7.2 formula can go negative; the current hour hasn't sold yet when an event is applied.
- 2026-11-16 — Immediate cold-chain delivery = ceil(0.5 × base_daily_units) to both stores (`emergency_delivery_days`). — §8 doesn't size it; half a day is visible in the demo without swamping the shelf.
- 2026-11-16 — Base SKU config moved to `backend/scripts/sku_base.json`; `data/seed/skus.json` is now generated by `build_seed_all.py`. — DATA_SOURCES says skus.json is a merge of base + FoodKeeper + OFF; one hand-edited input, one generated output.
- 2026-11-16 — Bananas and avocados split from a shared `fruit` category into `bananas` / `avocados`. — They have different CO₂e factors (0.86 vs 1.05 kg/kg); categories key CO₂e.
- 2026-11-16 — Added `delivery_every_days` per SKU (bakery + seafood 1, others 2; assumed, same for both stores). Store A par and Store B PO cover one delivery cycle. — With daily delivery for everything, order-up-to never holds stock long enough to waste (Phase 1 finding).
- 2026-11-16 — Added `fresh_picker_share` (both stores): that share of each hour's demand takes the newest units, the rest buy FEFO. — Shoppers picking from the back is a real cause of retail waste; perfect FEFO isn't realistic.
- 2026-11-16 — Calibrated `fresh_picker_share = 0.5`, `store_a_par_mult = 2.0` (spec 1.25), seafood delivered daily: chosen by Store A waste per category vs FAO 2011 retail figures only (Store B results not used). The seafood change was made after seeing Store A seafood at 20.8% vs FAO 9%. — §13/DATA_SOURCES §5 allow global, defensible calibration; no per-seed tuning.
- 2026-11-16 — `base_daily_units` stays illustrative; Favorita supplies dow weights + promo-lift check only. — Family-level medians don't map to individual SKUs; any scaling factor would be arbitrary.
- 2026-11-16 — Added a day-level demand shock per SKU (Gamma, mean 1, `demand_daily_cv = 0.3`, assumed), shared by both stores via CRN and unseen by every forecast. — Without it Store B's forecast equalled true demand (an oracle), giving ≈98% reduction; real day-level fresh forecasts carry roughly 20–40% error.
- 2026-11-16 — Gross margin uses COGS = goods received − closing stock at cost (spec §9 had no closing-stock credit). — Store A's larger end-of-week stock was counted as pure loss, inflating "net margin recovered" (from $697 to $2,332 on the demo).
- 2026-11-16 — FoodKeeper records hand-picked per SKU (`sku_base.json → foodkeeper.{id, field}`) instead of keyword matching; DOP_* ("from date of purchase") columns accepted. — Keyword matching picked muffins for bananas and croutons for sourdough. Milk #27 only says "Package use-by date", so it keeps 144 h (cited).
- 2026-11-16 — Final calibration with all real data: `fresh_picker_share = 0.7`, `store_a_par_mult = 1.5` (re-swept on Store A vs FAO only; supersedes 0.5 / 2.0). Cherry tomatoes (FoodKeeper pantry 10 d) can't reach FAO's 12% in a 7-day run; accepted rather than shortening a sourced shelf life.
- 2026-11-16 — DEMAND / PRICING / PROCUREMENT / bundling log templates stay in `app/sim` next to their math; `agents/orchestrator.py` adapts engine `LogDraft`s to `LogEntry` via `AgentBus` and adds knowledge agents (RAG stub now). No per-agent wrapper classes. — A wrapper per agent would only re-route the same data; keeping text beside the number means a message can't disagree with what it explains.
- 2026-11-16 — Live NOAA only feeds the header widget (`WeatherNow`); the simulation always uses the committed `weather_snapshot.json`. — Determinism (rule 1); DATA_SOURCES §4 "live mode is a toggle" left for later.
- 2026-11-16 — WebSocket handler uses an anyio task group (push + pull), not `asyncio.TaskGroup`. — Starlette cancels apps via anyio cancel scopes; asyncio.TaskGroup surfaced that as CancelledError on disconnect.
- 2026-11-16 — A second rainstorm while one is active, events after tick 167, and unknown cold-chain SKUs return 409 with the error envelope. — The UI disables these buttons; the API enforces it too.
- 2026-11-16 — Reset uses an inline confirm in the telemetry bar, not `window.confirm`. — Native dialogs block the page (and browser automation); FRONTEND §4 only asks for a confirmation.
- 2026-11-16 — ESL surplus text reads "N won't sell within 24 h", not "at risk of waste". — §5.2 `surplus_risk_units` is stock beyond the next 24 h of sales; for long-life items (milk, 139 h) it is not waste risk (rule 8, honest UI).
- 2026-11-16 — The 21:00 PO log line is stamped with the tick it was computed in (was the next hour). — The PO uses `from_tick = t+1` for "first unsold hour"; the log time should be 21:00.
- 2026-11-16 — Waste chart: Store A line `#7C8BA1` (token `chart-a`), dashed; Store B accent `#38BDF8`. — The spec's `baseline #94A3B8` vs accent failed the dataviz validator on the panel surface (normal-vision ΔE 11.6 < 15). `#7C8BA1` passes (ΔE 16.1, CVD 13.9, contrast ≥ 3:1); dashing + legend + direct end labels + table view mean colour is never the only cue.
- 2026-11-16 — Formula drawer refetches `/sim/skus/{id}/formula` on every tick while open and shows "computed D… HH:00". — The breakdown is the decision of the previous tick; refreshing keeps it in step with the live price.
- 2026-11-16 — Zone D shows the waste chart beside the tabs (not a third tab). — FRONTEND §4 allows either; side-by-side keeps the headline comparison always visible.
- 2026-11-16 — Preset frames live in `frontend/public/frames/` (not `src/assets/frames/`) and the browser sends the image bytes with every scan (resized to ≤ 1024 px JPEG client-side). — One copy of each image; live mode can analyse presets without the backend holding images; no Pillow on the server.
- 2026-11-16 — Bounding boxes are absolutely positioned elements over the `<img>` in % of the 0–1000 grid, not a `<canvas>`. — Same result, crisp at any size, and the labels stay real text for screen readers.
- 2026-11-16 — Draft vision fixtures were hand-written from the downloaded frames; Frame 3 uses mold + soft_spots + leakage (α 2.5) instead of the spec's "ethylene_bruising". Frame 2 shows bananas only (targets BANA-01, α 1.46). — No key yet; ethylene bruising isn't visible on a strawberry. Regenerate live and review when a key is set.
- 2026-11-16 — Until Phase 7, the RAG agent logs the FoodKeeper record found by direct lookup for vision scans, labelled "direct lookup". — Citation is real and honest; vector/BM25 retrieval replaces it in Phase 7.
- 2026-11-16 — Added `google-genai` (spec'd vision SDK) and `python-multipart` (FastAPI form/file uploads).
- 2026-11-16 — BM25 implemented in ~20 lines in `app/rag/retriever.py` instead of the `rank-bm25` package. — Corpus is 35 chunks; Okapi BM25 is a few lines and avoids a dependency. `bm25.json` still stores the tokenised corpus as specified.
- 2026-11-16 — Vector mode embeds every templated query once at startup (`Retriever.warm`); inside a tick any uncached query uses BM25. — Retrieval runs in the synchronous tick; it must never wait on the network or burn free-tier quota per tick.
- 2026-11-16 — RAG queries use plain produce nouns (`NOUN` map) and knowledge sources only (no Open Food Facts metadata). — Full product names made barcode-metadata chunks outrank handling guidance.
- 2026-11-16 — Box building swaps away from producer+sensitive pairs; a clash is accepted only when the box would otherwise fall below 2 units, and is flagged (warn) with a citation. — AI_PIPELINE §2.4 "warn and swap if possible", without forcing clashes just to fill a third slot.
- 2026-11-16 — Architecture modal uses the native `<dialog>` (`showModal`) and lists nodes by layer with "→ feeds" text instead of drawn SVG edges; agents pulse when they logged on the latest tick. — Native focus trap/Esc/backdrop; the flow reads the same and stays accessible text.
- 2026-11-16 — `WasteChart` is lazy-loaded. — Recharts was 368 kB of a 566 kB bundle; the main bundle is now 198 kB.
- 2026-11-16 — Live test (gemini-3.8-flash): calls take ~38 s. Added `VISION_TIMEOUT_S` (default 60) and no retry after a timeout (validation/transport errors still get 1 retry). — The 20 s limit timed out twice and each retry spent free-tier quota.
- 2026-11-16 — Vision prompt: "if the image is not of food on a shelf → other" relaxed to "if the image shows no food products"; close-ups are graded. — The live model rejected our product close-ups as "not a retail shelf".
- 2026-11-16 — Frame 3 fixture corrected from mold to freeze damage (soft_spots, leakage, discoloration, surface_moisture; α 2.35, was 2.5). — The live model identified ice crystals, and on inspection it was right; honest labels beat the spec's target α. Fits Frame 3's "thermal anomaly" name.
- 2026-11-16 — Restored `.env.example` (renamed to `.env` locally and dropped from the repo by the Phase 7 `git add -A`).
- 2026-11-16 — Vision model `gemini-3.5-flash-lite` (~2–6 s per call) instead of `gemini-3.8-flash` (~38 s); `gemini-2.5-flash-lite` is listed but closed to new keys (404). — Cheaper and fast enough for a live click.
- 2026-11-16 — 4xx errors from Gemini are not retried. — A bad model name, auth or quota error can't succeed on retry; it only spends quota.
- 2026-11-16 — Free tier counts each text in an embedding batch as one request (100/min). Warm-up trimmed to 30 queries (only producer+sensitive ethylene pairs are ever asked), and query embeddings persist in `data/rag/query_cache.npz` (keyed by model, committed). — Render's free tier restarts often; a deployed server now warms with zero embedding calls.
- 2026-11-16 — Frame fixtures regenerated live and hand-reviewed. Frame 3 kept as freeze damage although flash-lite said "mold": the stronger model and visual review both see ice crystals. Quality scores for Frames 2–3 set to the spec's story values (6.4, 3.8); each change is listed in the fixture's `_note`.
- 2026-11-16 — Demand pull-forward (both stores): `pull_forward_share = 0.5` (assumed) of markdown-induced extra demand becomes a per-SKU debt repaid from later hours' base demand (≤ 50% of an hour). Optional `demand_model = constant` ((P/P_base)^ε; gap price P = P_base·(V_t/V_f)^(1/ε)); linear stays default. — Removes "free" demand from price cuts (Favorita promo lift is only 1.02–1.36×). Seeds 1–20: linear 71.3% ± 10.2 (was 75.2%); constant 46.1% ± 47.7 (unstable). **Store A now runs above FAO (berries 22.8%, seafood 17.4%) — recalibration pending.**
- 2026-11-16 — Recalibrated after pull-forward, Store A vs FAO only: `fresh_picker_share = 0.7`, `store_a_par_mult = 1.25` (the spec default; |A−FAO| 3.7 pp). No events 57.8% ± 8.5; demo 50.0%. Supersedes 0.7 / 1.5.
- 2026-11-16 — Per-session simulations: `Sessions` keeps one `SimController` per `X-Session-Id` header (`?session=` on the WebSocket), id from the tab's sessionStorage; invalid/missing ids share one simulation; LRU cap 25, evicted loops stop. — The public URL meant every visitor drove the same week. Retriever + weather service stay shared.
- 2026-11-16 — Store A labels (`esl_a` in snapshot + delta) with a Zone C toggle; Store A "shelf life" is its printed date, which is all it knows. CSV export at `GET /api/sim/report.csv` (hourly waste + revenue for both stores, KPIs appended), per session.
- 2026-11-16 — `WEATHER_PROVIDER=open_meteo` (Dhaka default) for the header widget; `scripts/snapshot_open_meteo.py` rebuilds the simulation's weather snapshot in the same schema. NOAA stays default.
- 2026-11-16 — Not added at first: `httpx2` (to silence Starlette's TestClient deprecation) — unvetted at the time; superseded below. google-genai's SyntaxWarnings come from its own docstrings at compile time and are left visible.
- 2026-11-16 — Constant-elasticity model re-run after recalibration (fresh 0.7, par 1.25): seeds 1–20 **4.0% ± 33.3** (linear 57.8% ± 8.5). — Linear stays the default; constant is CLI-only (`--demand-model constant`), so the server and the formula drawer use linear. Not tuned to look better (rule 8).
- 2026-11-16 — Baseline-store labels: ribbon reads "Last-day markdown" (not "Surplus risk") and the "baseline store $X" footer is hidden in that view. — Store A doesn't forecast surplus; its only markdown is the printed-date 50%.
- 2026-11-16 — Added `httpx2` (dev only). — Starlette 1.10's TestClient deprecates plain `httpx` and imports `httpx2` when present; it is the httpx author's successor package (github.com/pydantic/httpx2). Not installed on Render (dev group).
- 2026-11-16 — UI redesign to the owner's light mock (`frontend.jpg`): sidebar tabs (Dashboard, Inventory, Forecast, Pricing & Discounts, AI Agents, Orders, Analytics, Data Ingestion, Settings, Help), hash routing, profile name saved in localStorage. — Judges found the single dense screen hard to read. Everything shown is real sim data: KPI deltas are the change over the last 24 simulated hours from the chart history (`ChartPoint` gained `co2e_avoided_kg` and `net_margin_recovered_usd`), freshness % = `rsl_hours / shelf_life_hours` (new `EslView` field), alerts are derived from the snapshot. The mock's static numbers ("Freshness 92%", "↑4.2%") were not copied; the scanner card shows the vision score as "Quality x/10".
- 2026-11-16 — Accounts: email + password sign-up/login, profile (name, store) per user, each user's own simulation, guest mode kept. Postgres on Neon free (`DATABASE_URL`, new dep `psycopg[binary]`), SQLite fallback offline; stdlib scrypt + HMAC tokens (no auth library); in-memory login rate limit. — The owner asked for users to see their own dashboards instead of a fixed "Atiqur" profile; Render's free disk is wiped on restart, so accounts need an external free DB. Simulations stay in memory (a restart starts a new week). The WebSocket takes the token as a query parameter (browsers can't set headers on it), so it may appear in server access logs; acceptable for a demo.
- 2026-11-17 — Security pass: event payload typed (`EventPayload`: `skus` ≤ 8, `immediate`; extra keys rejected); token signature compared as bytes; login limiter no longer grows on lookups and prunes past 10k keys; sign-ups capped 10/h per client and 200/h per instance; request bodies capped at 6 MB while streaming; `?token=` redacted from uvicorn logs; Vercel security headers (`frontend/vercel.json`). — Malformed payloads returned 500 or were stored and broadcast to every client; a non-ASCII token crashed the request; uploads had no server-side size cap (Starlette spools file parts to disk unbounded). Supersedes the access-log caveat above.
- 2026-11-17 — Sign-out revokes tokens (`users.sessions_after`, added by an idempotent ALTER on startup; tokens carry `iat`; checked per request through a per-process cache). Sign-out applies to every device. Failed logins run scrypt against a dummy hash so timing doesn't reveal accounts. Sign-up limit keys on Cloudflare's `True-Client-IP` / `CF-Connecting-IP` (Render appends to a client-sent X-Forwarded-For). Guest and signed-in sessions have separate LRU caps; watched runs are evicted last. — Closes the remaining audit items. Sign-up still answers "already exists": hiding that needs email verification.
- 2026-11-17 — Email verification + saved runs. Sign-up creates an unverified account and emails a 6-digit code (stdlib `smtplib`, Gmail app password via `SMTP_USER`/`SMTP_PASSWORD`; dev without SMTP logs the code; prod without SMTP pauses sign-up). `/auth/verify` needs code **and** password, so signing up first with someone's address can't capture it; re-signing an unverified address replaces its details. Codes: hashed, 15 min, 5 tries, 1 per minute. Accounts that existed before are marked verified. Signed-in runs persist as `(seed, tick, event timeline)` in a `sims` table and are replayed on load (~0.2 s for a full week) — the engine is deterministic, so logs/chart/POs come back identical; saves are coalesced (≤ 1 per 5 s while playing, plus pause/reset/shutdown) and run off the event loop. If loading fails the run isn't saved, so a DB blip can't overwrite progress. Guests stay memory-only. — Owner asked for verified email sign-up with guest access kept, and for account data to be saved. Caveat: a change to seed data or engine maths between deploys replays a saved timeline into slightly different numbers.
- 2026-11-18 — Login screen rebuilt from the owner's light mock (`login.jpg`): form left, produce photo behind an SVG green wave right; phones get the photo as a top-right corner blob. Photo: Unsplash (Michael Schmid, 1200 px, credited in `frontend/public/CREDITS.md`) because the mock's own photo is ~300 px wide. The mock's Google/Microsoft row became "Continue as guest" (no OAuth app exists, and showing dead buttons breaks rule 8). "Forgot your password?" is real: `POST /auth/forgot` always answers the same and mails in a background task (no account enumeration by content or timing), `POST /auth/reset` takes the code + new password, confirms the email and signs out every other device. A successfully used code now lifts the 1-per-minute resend cooldown.
- 2026-11-18 — Dark theme from the owner's mocks (`darkTheme.jpg`, dark row of `login.jpg`). Colour tokens are CSS variables (RGB channels, so `/alpha` still works) set on `:root` and overridden on `.dark`; Tailwind `darkMode: 'class'`. Components keep their token class names; only hard-coded hex (charts, login, KPI tiles) got `dark:` variants or `rgb(var(--c-*))`. Sun/moon toggle in the top bar and on the login card; choice kept in localStorage, default follows the OS. — Owner asked for a dark theme for the app and login.
- 2026-11-18 — English/Bengali UI. `t()` (`frontend/src/lib/i18n.ts`) is keyed by the English text and only accepts keys present in `lib/bn.ts`, so typecheck fails on any untranslated string; `npm run lint` also checks every Bengali string keeps its `{placeholders}`. Language toggle in the top bar and on the login card; choice kept in localStorage, default English. Noto Sans Bengali added to the existing Google Fonts request. Not translated: anything the server sends (agent reasoning log, product names, alert reasons, error messages) and the user's own profile name. Digits stay Latin so numbers match the charts, CSV and log. — Owner asked for a Bengali option.
- 2026-11-18 — Hackathon-rubric pass (`project_submission_scoring_rubric.md`). Added, all optional and offline-safe: **(1)** "Explain in plain words" on agent log lines — `POST /api/explain`, Gemini or a local Ollama model (`LLM_PROVIDER`), grounded on graph facts + retrieved chunks; a guardrail replaces any answer containing a number not in the log or sources with template text; answers cached by input. The LLM still sets nothing (rule 2). **(2)** RAG: semantic variable-size chunking, Anthropic-style contextual retrieval (a context sentence per chunk, written by Gemini at build time and reused while the chunk text is unchanged; metadata sentence offline), a knowledge graph (`data/rag/graph.json`) used for graph-expanded retrieval (follows ethylene `CLASHES_WITH` edges), and a 30-query labelled eval (`scripts/eval_rag.py`: BM25 contextual MRR 0.916 vs plain 0.839; vector 0.983). **(3)** Two MCP servers (`app/mcp/`, stdio + streamable HTTP, new dev dep `mcp`), registered in `.mcp.json`. **(4)** `GET /api/report` (cached headless week) for automation; an n8n workflow (`automation/n8n/`); GitHub Actions CI with a weekly benchmark. **(5)** Optional mirrors: pgvector (`scripts/sync_pgvector.py`, same Neon DB), Neo4j over its HTTP Query API (`scripts/sync_neo4j.py`, no driver), DuckDB/Parquet warehouse (`scripts/export_warehouse.py`, new seed-group dep `duckdb`). The app keeps retrieving from the committed files so the demo needs no database. **(6)** Vite allows `*.trycloudflare.com` / `*.ngrok-free.app` hosts for tunnelled demos. — The owner asked to meet the rubric items that apply to the build; form-only items are answered in `docs/SUBMISSION.md`.
- 2026-11-18 — Three more read-only MCP servers (`vision`, `demand`, `warehouse`) wrapping existing modules; the warehouse one opens DuckDB read-only with external access off and allows one SELECT/WITH. `LLM_PROVIDER=openai_compat` for any OpenAI-compatible local server (llama.cpp, LM Studio). Local models get 4× the output cap and `<think>` stripping so reasoning models (DeepSeek-R1) answer instead of timing out mid-thought.
- 2026-12-23 — Store B learns the day's demand from its own sales (Gamma–Poisson posterior, SIMULATION_ENGINE §4.5). — Its forecast ignored everything already sold that day. When added: seeds 1–20 57.8% → 64.9%, check seeds 21–60 54.5% → 60.5%. Trade-off kept and shown: roughly 10% less extra margin, because slow days are marked down harder.
- 2026-12-23 — Pull-forward debt is based on units sold, not demand. — A sold-out, marked-down SKU was borrowing future demand although nobody bought anything; found because the stores differed with every Store B mechanism off. Store A's mean gap to FAO moved 3.7 → 3.4 pp, so no recalibration.
- 2026-12-23 — Boxing window 8 h → 24 h (`bundle_rsl_threshold_h`). — At 8 h a stranded batch was often boxed overnight and every box expired before it could sell (demo week: 80 kg of bananas in one hour). Chosen on seeds 1–20, confirmed on 21–60 (calm 59.6% → 64.1%, disrupted 66.7% → 70.0%, margin up in both); results are flat from 16 h to 48 h. Capping boxes at expected box sales was tried and dropped: it wasted more.
- 2026-12-23 — Evidence tables (ablation + sensitivity) precomputed to `data/evidence.json` and shown on Analytics, for both a calm and a disrupted week. — 600 runs are too slow for Render's free CPU; a test fails if the file goes stale. Both weeks are shown because some arms look good in only one (constant elasticity: 75.0% disrupted, 27.7% calm). Saved runs replay with the new engine, so their numbers change.
- 2026-12-23 — Dashboard opens with a live scene of both stores (`TwinStage.tsx`); motion elsewhere only marks changes (FRONTEND "Motion"). — The comparison is the product, and four KPI cards didn't show it. Hand-drawn SVG and CSS, no animation library: +14 kB of JS before gzip.
