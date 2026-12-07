# IntelliOps CoE

[![CI](https://github.com/CodexManvik/intelliops/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/CodexManvik/intelliops/actions/workflows/ci.yml)

**Agentic AIOps — real detection, diagnosis, and automated remediation with a human in the loop.**

> An end-to-end AIOps platform written in Rust: seven platform services, a React operator console, a real Kubernetes remediation path, anomaly detection and AI-assisted diagnosis, and a financial-reporting sample system as its target. Remediation is gated and every decision is audited.
>
> **The console defaults to mock data.** `VITE_DATA_MODE` is `mock` unless you set it to `live` (see [Quickstart](#quickstart)); in mock mode the numbers are scripted, not read from the running stack. In live mode they come from the platform services.
>
> It began as a Python application and was [rebuilt in Rust](#python-vs-rust) against recordings of the original's behaviour. The Python version is preserved on the [`python-legacy`](https://github.com/CodexManvik/intelliops/tree/python-legacy) branch.

**[Website: see how it works](https://codexmanvik.github.io/intelliops/)**

---

## Demo

Screen captures of the operator console, one per stage of an incident. Click a thumbnail to play the clip (mp4, 0.5-1.1 MB each). The repository does not record whether each was captured on mock or live data.

| | | |
|---|---|---|
| [![Record](site/public/clips/record.jpg)](site/public/clips/record.mp4)<br>Record | [![Correlate](site/public/clips/correlate.jpg)](site/public/clips/correlate.mp4)<br>Correlate | [![Diagnose](site/public/clips/diagnose.jpg)](site/public/clips/diagnose.mp4)<br>Diagnose |
| [![Approve](site/public/clips/approve.jpg)](site/public/clips/approve.mp4)<br>Approve | [![Verify](site/public/clips/verify.jpg)](site/public/clips/verify.mp4)<br>Verify | [![Agent activity](site/public/clips/agent.jpg)](site/public/clips/agent.mp4)<br>Agent activity |

Console screenshots (light and dark themes are both in [`docs/screenshots`](docs/screenshots)):

| Overview | Incidents | Governance | Agent activity |
|---|---|---|---|
| ![Overview](docs/screenshots/dark-1-overview.png) | ![Incidents](docs/screenshots/dark-2-incidents.png) | ![Governance](docs/screenshots/dark-3-governance.png) | ![Agent activity](docs/screenshots/dark-4-agent-activity.png) |

Architecture and flow diagrams are in [`docs/diagrams`](docs/diagrams) (open `index.html`), for example:

![Architecture](docs/diagrams/01-architecture.light.svg)

![Incident flow](docs/diagrams/02-incident-flow.light.svg)

---

## What it does

Modern cloud estates emit a lot of alerts, and much of it is noise. SREs spend on-call hours triaging it instead of fixing things.

IntelliOps attacks that from four angles simultaneously:

| Problem | What IntelliOps does |
|---|---|
| Alert storm → unreadable noise | Collapses raw alerts into a handful of meaningful **Situations** using online ML (z-score, robust seasonal, or a trained IsolationForest) |
| "Which service, which cause?" | Enriches each Situation with deploy history, topology, and metric evidence; ranks hypotheses; explains the top one in plain language |
| "Can we automate the fix?" | Executes safe, reversible remediation — scale, restart, rollback, config patch — after a pre-flight rehearsal on an isolated cluster clone |
| "Did it work, and who approved it?" | Re-checks the firing metric after every fix; rolls back if unhealthy; writes every decision to an immutable audit trail |

And the system **learns**: every outcome (success, rollback, escalation) feeds back into the correlation model, so accuracy compounds rather than freezing at deployment-day quality.

---

## What's actually running

The backend runs with one `docker compose up` (the console is started separately, see [Quickstart](#quickstart)):

- **Seven platform services** (Rust: tokio and axum) talking over Redis Streams: `ingestion`, `correlation`, `rca`, `action`, `governance`, `feedback`, `read`
- **Real Prometheus** scraping real, breakable targets
- **A live SSE pipeline** that streams each incident through Detect → Correlate → Diagnose → Approve → Execute → Verify
- **Real Kubernetes remediation** on a kind or k3s cluster: approving a fix restarts or scales a real pod, and a real health check verifies it
- **Postgres-backed durable state**: the audit trail, playbook registry, pending approvals and the detector's learned baseline survive a restart
- **Meridian**, a four-service sample system (`meridian-gateway`, `-validation`, `-aggregation`, `-reporting`) with eight fault types, plus the `demo-app`. All five are one Rust binary (`crates/sim`) started with different names, running alongside as the things being watched
- **Grafana, Loki and Alloy** for logs and metrics (see below)

The compose file therefore has 12 application containers (7 platform + `demo-app` + 4 Meridian) plus Redis, Postgres, Prometheus, Loki, Alloy and Grafana. The Cargo workspace has 15 crates: those 8 binaries and 7 libraries.

---

## Architecture

```
 telemetry                ┌───────────────────────────────────────────────────────┐
 sources                  │              governance-service (CoE)                 │
 (Prometheus,             │        RBAC · audit log · playbook registry           │
  Loki, OTel)             └──────▲ sync approval gate ─────────▲ audit (async)───┘
      │                          │                              │
      ▼                    ┌─────┴──────┐   ┌──────────┐   ┌──┴───────┐   ┌──────────┐
 ┌──────────┐              │correlation │   │   rca    │   │  action  │   │ feedback │
 │ingestion │──raw────────▶│ detect +   │──▶│ enrich + │──▶│ approve, │──▶│ label +  │
 │normalize │              │ cluster →  │   │ rank +   │   │ execute, │   │ retrain  │
 │ + dedup  │              │ Situation  │   │ runbook  │   │ rollback │   │ (metrics)│
 └──────────┘              └─────▲──────┘   └──────────┘   └──────────┘   └────┬─────┘
                                 │                                              │
                                 └──────────────── retrain (closed loop) ───────┘
                                          ▲
                                   read-service (CQRS)
                                   React console (SSE)
```

The platform services communicate over an event bus. The only synchronous step is `action → governance` — the human-in-the-loop gate is enforced in the call graph itself, not by convention. Full walkthrough in [flow.md](flow.md); the reasoning behind every decision is in [architectural.md](architectural.md).

### Design principles

1. **Augment, don't replace** — IntelliOps sits alongside your existing observability and ticketing stack; it never becomes the system of record
2. **Human-in-the-loop by construction** — automated action is structurally gated on a governance decision; the gate fails closed
3. **Reversible-only automation** — the system only automates what it can undo; it verifies health after acting and rolls back when the metric doesn't recover
4. **The loop closes** — every remediation outcome is training data; the correlation model improves as it operates
5. **Open-source-first** — every named tool sits behind an interface and is swappable; no vendor lock-in

---

## Tech stack

| Concern | Default | Opt-in |
|---|---|---|
| Services | Rust 2024 · tokio · axum · serde | — |
| Event bus | Redis Streams (consumer groups, dead-letter, de-duplication) | at-least-once (`BUS_DELIVERY`) |
| Telemetry | Prometheus polling and `POST /ingest` | OpenTelemetry collector overlay |
| Detection | Online z-score | Robust seasonal, or isolation forest (`CORRELATOR_KIND`) |
| Runbook selection | Keyword rules | Sentence embeddings in pure Rust with [candle](https://github.com/huggingface/candle) (on in compose) |
| Remediation | Dry-run | Kubernetes API via [kube-rs](https://kube.rs) (`REMEDIATOR_MODE=k8s`) |
| Pre-flight | — | Rehearsal in a throwaway namespace (`SANDBOX_MODE=k8s`) |
| Persistence | Postgres (sqlx) | in-memory |
| Frontend | React · TypeScript · Tailwind | — |
| Auth | Off | Bearer token (`AUTH_MODE=token`) |
| Deploy | Docker Compose | Helm chart; amd64 and arm64 images |

---

## Python vs Rust

The backend was rebuilt from Python (FastAPI, SQLAlchemy, River, scikit-learn, sentence-transformers) to Rust. Both versions were measured with the same script on the same machine (a 12-thread laptop, Docker Desktop), on fresh containers, twice each. Ranges show both runs; raw results are in [docs/rust/baselines](docs/rust/baselines).

| | Python | Rust |
|---|---|---|
| Image: most platform services | 495 MiB | 42–54 MiB |
| Image: correlation and action | 3,916 MiB | 42 and 54 MiB |
| Image: RCA (includes the embedding model) | 495 MiB, without the model | 219 MiB, with it |
| Idle memory, seven platform services | 486–507 MiB | 111 MiB (97 of it RCA's model) |
| Idle memory, demo app and Meridian | 287–288 MiB | 9 MiB |
| `/ingest`, events accepted per second | 1,763–2,617 | 18,282–20,000 |
| Events per second through detection | 1,195–1,877 | 10,235–10,241 |
| `/ingest` p99 latency, 200-event batch | 156–234 ms | 31–32 ms |
| Cold start to ready | 2.6–5.6 s | 1.8–5.4 s |

**Read these honestly:**

- Part of the ingest gain is a design change, not the language: the Rust service publishes a batch to Redis in one round trip, which Python could also have done.
- Cold start is dominated by starting a container, so there is no meaningful difference to claim.
- The end-to-end time from a fault to an incident is set by the scrape interval and correlation window. The rewrite does not change it.
- The 3.9 GiB Python images were mostly PyTorch and scientific libraries.

### Why Rust suits this project

- **It fits on a free server.** About 120 MiB for every service and workload, against roughly 780 MiB before, plus multi-gigabyte images. Small ARM instances can run the whole platform.
- **The safety property is a type.** Remediation actions are a closed `enum`. Neither a person, a stored playbook nor a language model can express an action that is not in it, and the compiler checks every place that handles one.
- **A service that changes a live cluster should not fail late.** Every error path in action is explicit; unwraps are linted out of service code.
- **Small images, small attack surface.** The images are distroless: one binary, no shell, no package manager, running unprivileged.

**What Rust cost:** the first image build compiles everything and takes several minutes; there is no River or scikit-learn, so the isolation forest was written by hand; and trying out a new model is slower than in Python.

### How the behaviour was preserved

Before any Python was removed, its behaviour was recorded and the Rust code is tested against the recordings in [`testdata/`](testdata):

| Area | Recorded and replayed |
|---|---|
| Correlation engine | 20,800 operations, including suppression |
| Online detector | 9,000 samples (to 1e-12) |
| Remediation gates | 2,500 cases, effects in the same order |
| Health verification | 600 cases |
| Permission matching | 3,015 `fnmatch` cases |
| RCA ranking | 400 diagnoses |
| Embeddings | vectors above 0.9999 cosine similarity with sentence-transformers |
| `/ingest` | 93 well-formed and malformed requests |
| Wire format | live bus messages and API responses round-trip |

### Bugs the rewrite found

- **Rolling back to a revision did not roll back.** The old pod template was merged, so settings added later (such as resource limits) survived. Found by testing against a real cluster.
- **An approval could be recorded and still time out.** A decision landing as the wait ended was audited as approved while the outcome said `aborted:timeout`.
- **Embedding-based runbook selection never ran** in the compose stack: the image lacked the library, and it silently fell back to keyword rules.
- **One bad event half-published a batch** and answered 500 instead of refusing it.

Every intentional behaviour change is listed in [docs/rust/DECISIONS.md](docs/rust/DECISIONS.md).

---

## Quickstart

Prerequisites: Docker with Compose 2.24 or newer, and Node with npm for the console.

```bash
# Backend: Redis, Postgres, 7 platform services, Prometheus, demo app, Meridian, Grafana.
# The first build compiles the whole Rust workspace and takes several minutes.
docker compose -f deploy/docker-compose.yml up -d --build --wait

# Console, in live mode (the example file ships VITE_DATA_MODE=mock)
cd frontend && cp .env.example .env.local
# edit .env.local -> VITE_DATA_MODE=live
npm install && npm run dev
# open http://localhost:5173
```

`bash scripts/demo.sh` (or `make demo`) does the same in one command: it copies the env examples if they are missing, sets live mode, starts the stack and runs the console. Add `--no-console` for the backend only.

To skip the local build, `IMAGE_TAG=<commit sha> bash scripts/demo.sh --prebuilt` pulls the images the CI `publish` job pushes to GHCR (they are tagged by commit SHA only, there is no `latest`). It is not verified that those packages exist or are public, so treat that path as untested.

The compose stack was not started while this README was revised (no Docker daemon was available), so no startup time is claimed; CI's `compose-smoke` job is what exercises it.

**Logs, metrics and the audit trail in one place:** Grafana at
<http://localhost:3000> (on kind: <http://localhost:30300>). Every container's
logs (via Loki), the Prometheus metrics, and the Postgres audit trail on one
dashboard, viewable without logging in. See [docs/OBSERVABILITY.md](docs/OBSERVABILITY.md#4-logs-and-metrics-ui-grafana).

**Drive a real incident end to end:**

```bash
# Break the demo app and watch the pipeline animate in the console
./scripts/chaos.sh

# Approve the fix in the UI (Incidents → open Situation → Approve)

# Reset between runs — clears the detector baseline and read model
./scripts/reset.sh
```

Detection takes roughly **15–30 seconds** (the figure from [docs/DEMO.md](docs/DEMO.md)): a real Prometheus scrape cycle plus the detector needing a few samples to flag the anomaly, not a mock timer.

> **For a step-by-step demo walkthrough** (including real kind-cluster remediation), see [docs/DEMO.md](docs/DEMO.md).

### Set your operator name

```bash
# deploy/.env  (gitignored)
VITE_OPERATOR_NAME=your-name    # shows in approvals + audit trail
INTELLIOPS_LLM_ENDPOINT=https://api.groq.com/openai/v1   # optional: LLM explanations
INTELLIOPS_LLM_API_KEY=<your key>
INTELLIOPS_LLM_MODEL=llama-3.3-70b-versatile
```

---

## The Meridian sample system

Every incident in a demo needs a real target. **Meridian** (`crates/sim`, with its UI in `meridian-ui/`) is a four-service financial/audit reporting sample platform — gateway, validation, aggregation, reporting — with its own client portal and ops panel. It runs alongside IntelliOps in the same compose file and gives the pipeline something genuinely production-shaped to watch.

Each service emits a **USE+RED metric set** (13 gauges, including CPU, memory, disk, queue depth, DB-pool, request rate, error rate, p50/p99 latency; see [docs/MERIDIAN.md](docs/MERIDIAN.md)) and accepts **8 typed fault scenarios**, each moving a realistic cluster of those metrics rather than a single gauge.

[docs/MERIDIAN.md](docs/MERIDIAN.md) records three scenarios as having been run end to end, each producing a different expected diagnosis. That was run on the original Python version; It has not been re-run against the Rust services, so the table below is the expected behaviour, not a fresh measurement:

| Fault | Service | Expected diagnosis |
|---|---|---|
| CPU saturation | meridian-aggregation | `scale-service` |
| Error-rate spike | meridian-validation | `restart-pod` |
| Recent deploy + saturation | meridian-gateway | `rollback-deploy` (outranks saturation) |

Meridian is wired to IntelliOps through additive changes: a Prometheus scrape job per service and a broadened ingestion selector. See [docs/MERIDIAN.md](docs/MERIDIAN.md).

---

## Safety & compliance

- **HITL gate fails closed** — a timeout, rejection, or unreachable governance service means no action, never a default execute
- **Destructive-action denylist** — a typed vocabulary gate prevents catastrophic actions from being expressed at all; the action type is a closed Rust `enum`
- **Pre-flight sandbox** — fixes are rehearsed on an isolated namespace clone; a failed rehearsal blocks auto-remediation and surfaces the verdict in the UI
- **Immutable audit trail** — every RBAC decision, approval, execution, and outcome is recorded in Postgres, threaded by `correlation_id`
- **AI is bounded** — the AI can *draft* a runbook for a gap, but it cannot join the registry without a human approval; it can *rank* vetted playbooks by embedding similarity, but it never chooses an unvetted fix
- **Compliance mapping, not compliance** — [architectural.md](architectural.md) maps the design to NIST AI RMF, the EU AI Act and DORA. That is a design document, not an audit or certification.

---

## Test suite & CI

```bash
cargo test                                   # unit, recorded-behaviour and API tests
cargo clippy --all-targets -- -D warnings
bash scripts/smoke.sh                        # against a running compose stack
npm --prefix frontend run build              # type-check and contrast gate
```

Optional tests, skipped unless enabled:

- `INTELLIOPS_TEST_DATABASE_URL` runs the storage tests on a real Postgres.
- `INTELLIOPS_KUBE_TEST=1` runs remediation and the sandbox against the current kube context. Use a throwaway cluster.
- Model files in `models/minilm` run the embedding parity test.

CI runs all of these, plus Helm rendering, dependency audits and a full compose smoke test. On `master` it publishes amd64 and arm64 images.

---

## What's been built

| Area | Status |
|---|---|
| Seven-service closed loop (detect → diagnose → approve → execute → verify → retrain) | ✅ |
| Real Kubernetes remediation + rollback on a kind cluster | ✅ |
| Postgres persistence — audit trail, playbook registry, durable approvals, baseline snapshot | ✅ |
| Pluggable detectors — online z-score, robust seasonal, hand-written isolation forest | ✅ |
| Reliability-weighted + LLM-explained RCA with a committed CI benchmark | ✅ |
| Semantic runbook selection via embedding similarity (now on by default) | ✅ |
| AI-authored runbook drafting — propose-only, human-approval gate, type-safe actions | ✅ |
| Pre-flight sandbox rehearsal on an isolated namespace clone | ✅ |
| Destructive-action denylist (7 typed Deployment-scoped verbs; a closed Rust `enum`) | ✅ |
| Real-time React console — SSE pipeline view, audit explorer, light/dark theme | ✅ |
| Agent Activity trace — live step-by-step view of the AI runbook author as it works | ✅ |
| Meridian sample platform — 4 services, 8 fault scenarios | ✅ |
| Edge auth (bearer token, timing-safe), structured JSON logging, readiness probes | ✅ |
| Whole-stack Helm deploy; multi-arch images | ✅ |
| Rebuilt in Rust, checked against recorded behaviour | ✅ |

---

## Documentation

| Document | What it covers |
|---|---|
| [architectural.md](architectural.md) | Design principles, layer mapping, 34 ADRs with context and trade-offs (written against the Python version; historical record) |
| [flow.md](flow.md) | One-incident journey, bus topics, data contracts, per-function service reference |
| [docs/DEMO.md](docs/DEMO.md) | Guided two-act demo — live loop then real kind-cluster remediation |
| [docs/MERIDIAN.md](docs/MERIDIAN.md) | The sample platform — services, fault scenarios, results from the Python version, honest limits |
| [docs/rust/DECISIONS.md](docs/rust/DECISIONS.md) | Decisions of the Rust rebuild and every intentional behaviour change |
| [docs/BENCHMARKS.md](docs/BENCHMARKS.md) | Correlator benchmark — methodology, results table, where `robust`/`trained` win and cost |
| [docs/PERSISTENCE.md](docs/PERSISTENCE.md) | Postgres backend — schema, `STORE_BACKEND` switch, migrations, durable runtime state |
| [docs/UI.md](docs/UI.md) | Operator console — five views, mock vs. live mode, SSE architecture, theme system |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | Deploy guide, full env-switch table, auth model |
| [docs/OBSERVABILITY.md](docs/OBSERVABILITY.md) | Structured JSON logging, liveness vs. readiness probes |
| [deploy/k8s/README.md](deploy/k8s/README.md) | Real-remediation demo on a kind cluster |

---

## Repository layout

```
intelliops/
├── crates/
│   ├── contracts/      wire types and ids
│   ├── bus/ store/     Redis Streams; Postgres
│   ├── service/        config, probes, metrics, auth, shutdown
│   ├── ingestion/      normalize and publish telemetry
│   ├── detect/ correlation/   anomaly detection and incident windows
│   ├── rca/ embed/     ranking, embeddings, explanations
│   ├── action/         safety gates, Kubernetes, sandbox
│   ├── governance/ llm/       RBAC, audit, registry, AI runbook author
│   ├── feedback/       labelled outcomes, graduation
│   ├── read/           read model, live stream
│   └── sim/            demo app and Meridian
├── frontend/           React operator console
├── meridian-ui/        Meridian ops panel
├── deploy/             Dockerfile, compose, Helm chart, kind
├── scripts/            demo, chaos, reset, smoke, load test
├── site/               project website (Astro)
├── testdata/           recorded behaviour of the original
└── docs/               guides, diagrams, screenshots
```

---

## Why this exists

SRE/DevOps engineers spend much of their on-call time on manual log correlation and alert triage rather than resolution, and most AIOps setups treat correlation and remediation as disconnected, static systems that can't improve over time.

IntelliOps is built around two ideas:

1. **The loop closes.** Remediation outcomes feed back into the correlation model so accuracy compounds instead of freezing at deployment-day quality.
2. **A governed Center of Excellence, not a point tool.** RBAC, audit, rollback, and a shared playbook registry are a single control plane — countering the well-documented point-solution anti-pattern in AIOps adoption.

Targets from the original project proposal. These are goals, **not measurements**: IntelliOps has not been run against a production estate, and none of these figures has been measured.

| KPI | Proposal target |
|---|---|
| MTTR reduction | 40–60% |
| Alert volume reduction | 80–95% |
| Low-risk incidents auto-remediated | 30–60% (phased) |
| SRE on-call burden | ~30–40% reduction |

What *has* been measured is in [Python vs Rust](#python-vs-rust) and [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

---

## License

[MIT](LICENSE).
