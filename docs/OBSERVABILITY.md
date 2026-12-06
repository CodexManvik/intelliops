# IntelliOps CoE — Observability & readiness

This document covers **how the services report what they are doing and whether they are
healthy**: the structured JSON log format and its switches, and the split between a *liveness*
probe (`/health`) and a *readiness* probe (`/ready`) that actively pings the service's
dependencies. Read it alongside:

- [architectural.md](../architectural.md) - *why* (ADR-016 records the observability and readiness
  decisions; it was written against the Python version).
- [flow.md](../flow.md) - the per-service interfaces and status.

> **Status.** Both are implemented once in the shared service crate
> (`crates/service`, `init_logging` in `src/run.rs`, the probe routes in `src/http.rs`), so every
> service gets them identically. Logging defaults to human-readable **text**; the docker-compose
> stack sets every platform service to **json**.

---

## 1. Structured logging

### 1.1 The switches

| Env var | Default | Meaning |
|---------|---------|---------|
| `INTELLIOPS_LOG_FORMAT` | `text` | `text` or `json` |
| `INTELLIOPS_LOG_LEVEL`  | `INFO` | `DEBUG`, `INFO`, `WARNING`, `ERROR` (any other value falls back to info) |

- **`text`** is the default `tracing-subscriber` formatter, written to stderr.
- **`json`** emits one JSON object per line (JSON-lines) with the event fields flattened to the
  top level (`flatten_event(true)`), so a log aggregator can parse it without a grok pattern.
  `deploy/docker-compose.yml` sets `INTELLIOPS_LOG_FORMAT: json` on the platform services.

The exact set of keys per line is whatever `tracing-subscriber`'s JSON formatter emits for the
installed version; this document does not enumerate them. Run a service with
`INTELLIOPS_LOG_FORMAT=json` to see them.

---

## 2. Liveness vs. readiness

The two probes answer **different** questions, and both are added by the shared service crate so every service
exposes them identically. Both are always exempt from the auth gate (the middleware
short-circuits `/health` and `/ready` before the auth predicate runs), so a compose or k8s probe
never needs a token, in any `AUTH_MODE`.

### 2.1 `/health` — liveness (is the process up?)

```
GET /health  ->  200  {"service": "<name>", "status": "ok"}
```

`/health` checks nothing external. It returns `200` as long as the process can serve a request.
It is the **liveness** signal: if it stops answering, the process is wedged and should be
restarted. It never depends on Redis or Postgres, so a dependency outage does not cause a restart
loop.

### 2.2 `/ready` — readiness (are dependencies reachable?)

```
GET /ready  ->  200  {"ready": true}
            ->  503  {"ready": false, "failed": ["redis", "postgres"]}
```

`/ready` **actively pings** the service's dependencies on each call and reports which, if any,
are unreachable:

- **The bus is always pinged** (a Redis `PING`). A failure appends `"redis"` to the `failed` list.
- **The database is pinged only when the service has one** (the service was built with a store). A failure appends `"postgres"`. A service with no database is **bus-only**: it never claims a Postgres dependency it does not have.

The handler **never raises**: each check is wrapped so a failed dependency becomes an entry in
`failed`, and the response is `503` with the list, rather than a `500`. A probe consumer can read
the JSON body to see exactly which dependency is down.

Which services check the DB (those constructed with `.with_database(...)` in their `main.rs`):

| Service | Bus (`bus.ping`) | Postgres (`SELECT 1`) |
|---------|:----------------:|:---------------------:|
| ingestion | ✓ | — (no DB) |
| correlation | ✓ | ✓ |
| rca | ✓ | ✓ |
| action | ✓ | ✓ |
| governance | ✓ | ✓ |
| feedback | ✓ | ✓ |
| read | ✓ | — (no DB) |

(The Postgres column assumes a Postgres store. With the in-memory store there is no database to ping; I did not check how each service's `.with_database` behaves in that mode.)

---

## 3. Probe wiring

### 3.1 docker-compose

Each platform service in `deploy/docker-compose.yml` has a healthcheck that hits `/ready`. The
images are distroless (no shell, no `curl`), so the service binary answers its own check:
`/usr/local/bin/service healthcheck` opens a TCP connection to `localhost` and issues
`GET /ready` (`healthcheck` in `crates/service/src/run.rs`).

```yaml
x-healthcheck: &healthcheck
  test: ["CMD", "/usr/local/bin/service", "healthcheck"]
  interval: 10s
  timeout: 3s
  retries: 5
  start_period: 5s
```

`start_period` gives a freshly started service time to connect to Redis/Postgres before a
failing probe counts against the retry budget. Services listen on internal port `8000`.

### 3.2 Kubernetes

For a real cluster deploy, map the two probes to their matching Kubernetes probe kinds:

```yaml
    livenessProbe:
      httpGet: { path: /health, port: 8000 }
    readinessProbe:
      httpGet: { path: /ready, port: 8000 }
```

`livenessProbe -> /health` restarts a wedged process without being tripped by a dependency
outage; `readinessProbe -> /ready` pulls a pod out of the Service's endpoints while a dependency
is unreachable, without killing it, and lets it back in when the dependency recovers. See
[deploy/k8s/README.md](../deploy/k8s/README.md).

---

## 4. Logs and metrics UI (Grafana)

Every service's logs, the Prometheus metrics and the Postgres audit trail are
viewable in one place, at their own URL:

| Deploy | Grafana | Loki API | Alloy pipeline UI |
|---|---|---|---|
| docker-compose | <http://localhost:3000> | <http://localhost:3100> | <http://localhost:12345> |
| Helm on kind | <http://localhost:30300> | in-cluster `loki:3100` | in-cluster `alloy:12345` |

It opens on the provisioned **IntelliOps — Logs, metrics and audit** dashboard:

- **Service logs.** Every container's stdout/stderr, newest first. Filter by
  service, and use the search box, a case-insensitive regex over the line. For
  anything more, the *Explore* view accepts raw LogQL, for example
  `{service="action"} |= "remediation"` or
  `{service=~"rca|governance"} | json | level="WARN"`.
- **Log volume** and **errors/warnings per minute**, by service. Levels come from
  the JSON `level` field, so plain-text lines (redis, postgres) carry no level. (The WARN spelling in the LogQL example above is what `tracing` emits; I have not run that query against a live Loki.)
- **Metrics.** CPU, p99 latency, error rate and `service_up` straight from
  Prometheus. Explore can query any metric the stack scrapes.
- **Audit trail.** The latest 500 `audit_records` rows from Postgres (every
  diagnosis, approval, remediation and graduation). Empty when the in-memory store is used.

**How it works.** Grafana Alloy collects the logs: through the Docker socket in
compose, and through the Kubernetes API (`loki.source.kubernetes`, a
namespace-scoped read-only Role, no hostPath) in the chart. It drops the
`/health`, `/ready` and `/metrics` access lines, which were most of the volume,
lifts `level` out of JSON lines, and pushes everything to a single-binary Loki. Loki keeps
72h on local disk (an emptyDir in the chart, so a rescheduled pod starts empty).
Enabling the stack in the chart also switches the services to JSON logs
(`INTELLIOPS_LOG_FORMAT`).

**One copy of the config.** Everything lives in
`deploy/k8s/platform/files/observability/`, where compose bind-mounts it and the
chart reads it with `.Files.Get`. Only the Alloy discovery differs
(`deploy/observability/alloy-docker.alloy` for compose). The dashboard is a
provisioned JSON file (`intelliops-dashboard.json`) in that folder. The Python script that
once generated it is not in the repository, so edit the JSON directly.

**Access.** Anonymous visitors get read-only *Viewer* access, a local-demo
convenience. Editing needs the admin login (`admin`/`admin` unless you set
`GRAFANA_ADMIN_PASSWORD` in compose or `observability.grafana.adminPassword` in
the chart). For anything shared, turn anonymous access off (`GRAFANA_ANONYMOUS=false`,
or `observability.grafana.anonymous=false`) and point the Postgres datasource at a
read-only role.

---

## 5. Platform self-metrics (`/_metrics`)

Every platform service exposes Prometheus
metrics about *itself* at `/_metrics` (not `/metrics` — read and feedback already
serve token-gated JSON business metrics there):

- `intelliops_http_requests_total{service,method,path,status}`
- `intelliops_http_request_duration_seconds{service,method,path}` (histogram)

`path` is the matched route template, so path parameters do not add label
cardinality. Like `/health` and `/ready`, `/_metrics` is exempt from `AUTH_MODE`
so Prometheus can scrape it without a token. The `intelliops` scrape job is in
`deploy/prometheus.yml` (compose) and the chart's `prometheus.yaml` (k8s).
Meridian opts out (`metrics=False`): it is the monitored workload, not the platform.
