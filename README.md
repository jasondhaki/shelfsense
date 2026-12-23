<div align="center">

<img src="frontend/public/icon-192.png" alt="" width="88">

# ShelfSense

**AI shelf intelligence that cuts perishable food waste in grocery stores**

[![CI](https://github.com/jasondhaki/shelfsense/actions/workflows/ci.yml/badge.svg)](https://github.com/jasondhaki/shelfsense/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React 18](https://img.shields.io/badge/React-18-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Runs offline](https://img.shields.io/badge/runs-fully_offline-15803D)
[![License: MIT](https://img.shields.io/badge/license-MIT-0F7B57)](LICENSE)

[**Live demo**](https://shelfsense-tau.vercel.app) · [Results](#results) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [Architecture](docs/ARCHITECTURE.md) · [Limitations](#limitations--read-before-quoting-the-numbers)

</div>

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/images/dashboard-light.jpg">
  <img src="docs/images/dashboard-dark.jpg" alt="ShelfSense dashboard on Day 4 of the demo week: a drawn scene of both stores, the baseline's waste bin nearly full and ShelfSense's a third full; KPI cards showing 65.4% less waste; the shelf inventory with expiry countdowns, freshness and live prices; and the freshness scanner">
</picture>

Two simulated grocery stores serve the **same shoppers** through the **same weather** for a week. One
runs on printed expiry dates, the other on ShelfSense. In the demo week ShelfSense throws away
**69% less food**: 64.0 kg instead of 207.6 kg.

> [!TIP]
> Try the [live demo](https://shelfsense-tau.vercel.app) without an account: choose **Continue as guest**. The API is on a
> free tier, so the first load can take up to a minute.

Built for the **FoodSphere AI** domain (food-waste reduction in retail).

## The problem

Grocery stores price and reorder fresh food by the date printed on the label. But a bruised punnet
of strawberries spoils long before its date, a rainy day empties the shop, and a flat "50% off on
the last day" comes too late. The result is food in the bin and margin lost.

## The solution

ShelfSense watches what is happening on the shelf and acts on it every hour.

| | Baseline store | ShelfSense store |
|---|---|---|
| **Shelf life** | Printed date | Effective-age model; camera scans shorten the life of damaged batches |
| **Demand** | Fixed level | Hourly forecast from weather, weekday, traffic and price, corrected by today's sales |
| **Pricing** | 50% off on the last printed day | Markdown sized to sell the stock before it spoils, with a price floor |
| **Ordering** | Fixed order-up-to level | Orders throttled when shelves are full or the weather turns |
| **Leftovers** | Binned | Discounted *Flash Surplus Mystery Boxes* that keep ethylene producers away from sensitive produce |

## Results

| Run | Waste reduction | Margin recovered |
|---|---|---|
| **Demo week**: rainstorm, cold-chain delay and a damaged-strawberry scan (seed 42) | **69.2%** | $817.65 |
| **Benchmark**: 20 calm weeks (seeds 1–20) | **68.0% ± 7.9** | $1,050 avg |
| **Held-out check**: 40 other calm weeks (seeds 21–60) | **64.1% ± 11.6** | $1,120 avg |

The target was at least 30%. The demo week also kept 143.6 kg of food out of the bin and avoided 185.0 kg of
CO₂e. Parameters are never tuned per seed. These are simulated results, so please read the
[limitations](#limitations--read-before-quoting-the-numbers) before quoting them.

### Which part earns it?

Seeds 1–20, with one mechanism at a time put back to the baseline's rule:

| | Disrupted week (demo events) | Calm week |
|---|---|---|
| **Everything on** | **71.6%** | **68.0%** |
| Without surplus boxes | 48.7% | 45.1% |
| Without dynamic pricing | 54.2% | 62.9% |
| Without smart ordering | 56.3% | 52.1% |
| Without camera checks | 58.6% | 68.0% (nothing is damaged, so nothing to see) |
| Without learning from today's sales | 67.9% | 62.0% |

### What if the assumptions are wrong?

If shoppers react half as much to discounts as ShelfSense believes, it still cuts waste by 62.5% in a
disrupted week. With four pessimistic assumptions at once (half the reaction, boxes selling at a third
of the rate, much noisier demand, every extra sale borrowed from later) it averages 36.0%, and the
worst single week is 9.2%. The app shows the full tables on its Analytics page:

![Analytics evidence tables: waste reduction with each mechanism switched off, and with each shopper assumption changed, against a dashed 30% target line](docs/images/evidence.jpg)

## Screenshots

**The week in motion.** The scene is drawn from live simulation data: weather, time of day, what is on
each shelf and how full each bin is.

![Demo week: the login screen, a guest dashboard running through a rainstorm and a cold-chain delay, a price formula opening, the dark theme, Bengali, and Analytics at 69% less waste](docs/images/demo.gif)

| A rainstorm cuts foot traffic | The week is over |
|---|---|
| ![Both stores in heavy rain with few shoppers](docs/images/scene-storm.jpg) | ![Both stores at night: the baseline threw away 207.6 kg, ShelfSense 64.0 kg](docs/images/scene-end.jpg) |

| Every price shows its formula | Agents log why they acted |
|---|---|
| ![Pricing page with electronic shelf labels and the salmon price formula open beside them](docs/images/pricing.jpg) | ![AI Agents page: a scanned photo with damage boxes, five agent cards and the reasoning log](docs/images/agents.jpg) |

| Demand forecast | Twin-store analytics |
|---|---|
| ![Forecast page with store weather and a stock versus demand chart](docs/images/forecast.jpg) | ![Analytics page: cumulative waste for both stores and the comparison table](docs/images/analytics.jpg) |

**On a phone**

<p>
<img src="docs/images/phone.jpg" alt="Phone dashboard in the dark theme" width="250">
<img src="docs/images/phone-menu.jpg" alt="Phone menu listing every page" width="250">
<img src="docs/images/phone-inventory.jpg" alt="Phone inventory page in the light theme" width="250">
</p>

<details>
<summary><b>In Bengali (বাংলা), and the sign-in screen</b></summary>
<br>

![Dashboard with the interface in Bengali](docs/images/dashboard-bn.jpg)

<img src="docs/images/signin.jpg" alt="Sign-in screen: create an account or continue as a guest" width="420"> <img src="docs/images/signin-bn.jpg" alt="The same sign-in screen in Bengali" width="420">

</details>

## Features

**Store dashboard**
- Live scene of both stores, KPI cards with 24-hour change, real-time alerts and a waste-reduction gauge.
- Shelf inventory with expiry countdowns, freshness, Nutri-Score and live prices. Click a product to
  see its price worked out step by step.
- Play, pause or fast-forward the week, and trigger a *Rainstorm* or *Cold-chain delay* to see how the store reacts.
- Pages for inventory, forecast, pricing, agents, orders, analytics and data sources, with CSV export.

**AI you can check**
- Five agents (vision, knowledge, demand, pricing, procurement) share one message bus, and each logs
  why it acted, with numbers.
- **The language model never sets a price, shelf life or order.** Those are plain arithmetic,
  specified in [`SIMULATION_ENGINE.md`](docs/SIMULATION_ENGINE.md). The model only reads photos and writes
  explanations.
- *Explain in plain words* is grounded in the log line, a knowledge graph and cited sources. An answer
  containing a number not found in them is rejected.
- Assumed values, such as price elasticities, are labelled as assumptions in the interface.

**Built for real use**
- English and Bengali, light and dark themes, phone layout, and support for reduced motion.
- Accounts with email confirmation keep your store and your week between visits, or continue as a guest.
- Runs with no API keys and no internet. Weather, vision and search each have an offline fallback.

## How it works

```mermaid
flowchart LR
  subgraph Inputs
    W[Weather]
    P[Shelf photos]
    K[Food-safety sources]
    S[Sales patterns]
  end
  subgraph Agents
    D[Demand]
    V[Vision]
    R[Knowledge]
    C[Pricing]
    O[Procurement]
  end
  E[["Simulation engine<br/>pure and deterministic"]]
  W --> D
  S --> D
  P --> V
  K --> R
  D --> E
  V --> E
  C --> E
  O --> E
  R -. citations .-> L
  E --> API[FastAPI]
  E --> L[Reasoning log]
  L --> API
  API -- "WebSocket, one update per simulated hour" --> UI[React dashboard]
```

- **Deterministic:** the same seed and events always give the same week, so every result can be reproduced.
- **Pure engine:** `backend/app/sim/` does no I/O. Agents are thin wrappers that run it each hour and log their reasoning.
- **Retrieval:** contextual chunks searched with BM25 or Gemini embeddings, plus a small knowledge graph for ethylene clashes.

| Layer | Technology |
|---|---|
| Backend | Python 3.12, FastAPI, Pydantic v2, NumPy, WebSockets |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Zustand, Recharts |
| AI (optional) | Google Gemini, or a local model through Ollama or llama.cpp |
| Data | FoodKeeper, Open Food Facts, Favorita, NOAA, DuckDB and Parquet exports |
| Quality | pytest, ruff, oxlint, GitHub Actions |

## Quick start

You need Python 3.12 with [uv](https://docs.astral.sh/uv/), and Node 20.19+ or 22.12+. No API keys are required.

```bash
git clone https://github.com/jasondhaki/shelfsense.git
cd shelfsense/backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

In a second terminal:

```bash
cd shelfsense/frontend
npm install
npm run dev
```

Open http://localhost:5173 and choose **Continue as guest**. To replay the demo week, press restart,
choose **Demo script**, then fast-forward.

### Run the simulation without the UI

```bash
cd backend
uv run python -m app.sim.cli --hours 168 --seed 42 --scenario demo   # the demo week
uv run python -m app.sim.cli --seeds 1-20                            # the benchmark
uv run python -m app.sim.cli --seeds 1-20 --calibrate                # baseline store vs FAO waste rates
uv run python -m scripts.build_evidence                              # rebuild the evidence tables
```

### Tests and checks

```bash
cd backend && uv run pytest -q && uv run ruff check .
cd frontend && npm run typecheck && npm run lint && npm run build
```

## Configuration

Everything is optional. Copy [`.env.example`](.env.example) to `.env` to turn on live services.

| To use | Set |
|---|---|
| Live photo grading | `VISION_MODE=live`, `GEMINI_API_KEY`, `GEMINI_VISION_MODEL` |
| Embedding search | `GEMINI_API_KEY`, `GEMINI_EMBED_MODEL`, then `uv run python -m scripts.build_rag_index --vector` |
| Explanations from Gemini | `LLM_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_TEXT_MODEL` (or the vision model) |
| Explanations from Ollama | `LLM_PROVIDER=ollama`, `OLLAMA_MODEL=qwen2.5:3b` |
| Explanations from llama.cpp or LM Studio | `LLM_PROVIDER=openai_compat`, `OPENAI_COMPAT_URL`, `OPENAI_COMPAT_MODEL` |
| Dhaka weather | `WEATHER_PROVIDER=open_meteo` (no key); `scripts.snapshot_open_meteo` rebuilds the offline snapshot |

Without these the app uses cached scans, keyword search and template text, and says so in the interface.

<details>
<summary><b>Integrations: MCP servers, report API, n8n, warehouse</b></summary>
<br>

- **MCP:** five read-only servers, all reusing the app's own modules —
  `shelfsense-sim` (run a week, benchmark seeds, price formula, list products),
  `shelfsense-knowledge` (cited search, product graph, explain a decision; resources for the
  credits and the graph), `shelfsense-vision` (grade a preset frame or a local photo → α),
  `shelfsense-demand` (live weather with snapshot fallback, hourly demand forecast per SKU) and
  `shelfsense-warehouse` (read-only SQL over the DuckDB warehouse; build it first with
  `scripts.export_warehouse`). Claude Code picks them up from [`.mcp.json`](.mcp.json); elsewhere
  run `uv run python -m app.mcp.sim_server` (stdio) or add `--http` for streamable HTTP on
  `http://127.0.0.1:8765/mcp` (knowledge 8766, vision 8767, warehouse 8768, demand 8769).
- **Report API:** `GET /api/report?seed=42&scenario=demo` returns a whole simulated week as JSON
  (deterministic, cached).
- **n8n:** import [`automation/n8n/shelfsense_daily_report.json`](automation/n8n/shelfsense_daily_report.json):
  every morning (or via its webhook) it runs the week, summarises it and posts to a Slack/Discord
  webhook if you set one.
- **CI:** GitHub Actions runs tests, lint, the retrieval eval and the frontend build on every push,
  and weekly records the 20-seed benchmark and the warehouse export as an artifact.
- **Warehouse:** `uv run --group seed python -m scripts.export_warehouse` writes Parquet tables
  and a DuckDB file of 21 simulated weeks to `backend/data/warehouse/`.
- **RAG eval:** `uv run python -m scripts.eval_rag` (hit@3 and MRR on 30 labelled queries).
- **Optional database mirrors:** `scripts.sync_pgvector` (chunks + embeddings into pgvector on the
  same Postgres as `DATABASE_URL`) and `scripts.sync_neo4j` (the knowledge graph into Neo4j AuraDB
  Free or a local Neo4j). The app itself reads the committed files, so neither is required.

</details>

## Project structure

```text
shelfsense/
├── backend/
│   ├── app/sim/        deterministic simulation engine
│   ├── app/            API, agents, retrieval, accounts, MCP servers
│   ├── data/           seed data, knowledge base, cached results
│   ├── scripts/        data builders, benchmarks, exports
│   └── tests/
├── frontend/src/       pages, zones, components, translations
├── automation/n8n/     daily report workflow
└── docs/               specifications and images
```

| Document | Covers |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | System design and the decisions log |
| [Simulation engine](docs/SIMULATION_ENGINE.md) | The exact maths behind every number |
| [AI pipeline](docs/AI_PIPELINE.md) · [Prompts](docs/PROMPT_LIBRARY.md) | Vision, retrieval and explanations |
| [Backend](docs/BACKEND.md) · [Frontend](docs/FRONTEND.md) | API contracts, components, motion |
| [Data sources](docs/DATA_SOURCES.md) | Where each dataset comes from |

## Data and credits

| Source | Used for |
|---|---|
| USDA FSIS FoodKeeper (CC0) | Shelf lives (lower bound of storage range), citations |
| Open Food Facts (ODbL) | Nutri-Score, packaging for 6 reference products |
| Kaggle — Corporación Favorita | Weekday demand patterns (aggregates only, never raw rows) |
| NOAA api.weather.gov | Weather snapshot (New York) and the live weather card |
| Open-Meteo | Optional weather for a Dhaka store |
| FAO (2011) Annex 4 | Retail waste rates, the calibration target for Store A |
| Poore & Nemecek (2018) via Our World in Data | CO₂e per kg |
| USDA AMS, UC Davis Postharvest Center | Ethylene producer / sensitive classes |
| Unsplash (Zoshua Colah, Matt L, Radek Sochocki) | Camera frames |
| Unsplash | Product photos ([credits](frontend/public/products/CREDITS.md)) |

Details, licences and dates: [`backend/data/seed/CREDITS.md`](backend/data/seed/CREDITS.md) and
[`frontend/public/frames/CREDITS.md`](frontend/public/frames/CREDITS.md).

## Limitations — read before quoting the numbers

- **It's a simulation.** Prices, costs, daily volumes and suppliers are illustrative.
- **Elasticities are assumed** (−1.4 to −2.2). Half of any markdown's extra sales is treated as
  borrowed from later hours (assumed share 0.5); real promotions in the Favorita data lift sales only
  1.02–1.36×. A constant-elasticity model is available (`--demand-model constant`) but swings
  widely between seeds and does much worse in calm weeks (27.7% ± 26.7 vs 68.0% ± 7.9, seeds 1–20).
- **Less waste costs some margin.** Learning from today's sales cuts waste further but marks down
  harder on slow days: about $86 less margin per calm week than without it.
- **Store A is calibrated, not observed.** Shopper behaviour (70% pick the freshest unit), delivery
  schedules and Store A's stock level (1.25 cycles) were set so its waste lands near FAO retail rates; cherry
  tomatoes (10-day FoodKeeper life) never expire in a 7-day run.
- **Day-level forecast error is assumed** (CV 0.3), and Store B is otherwise well informed.
- **Vision fixtures are hand-checked.** Cached scans are a reviewed extraction of three stock photos,
  not a trained, validated grader.
- **Sessions are in memory:** each browser tab gets its own simulation (up to 25 at once); a server restart
  or sleep on the free tier starts everyone over.

## License

The code is released under the [MIT License](LICENSE). Bundled data and photos keep their own
licenses, listed under [Data and credits](#data-and-credits).
