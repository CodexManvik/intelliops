# Port decisions

Source of truth for the Rust rewrite. One section per decision, numbered in
order and never renumbered; a changed decision gets a new section that
supersedes the old one. The owner delegated design decisions on 2026-11-28
("do everything autonomously ... really really impressive").

## ADR-001: Scope is all backend code
Status: accepted (2026-11-28)
Context: The owner asked for the rebuild to be complete.
Decision: Port every platform service, `common/`, Meridian and demo_app to Rust.
The React consoles stay. Python stays in the tree as reference until each
service's cut-over is proven.
Consequences: No Python runtime in the final deployment.

## ADR-002: Strangler port, one whole service at a time
Status: accepted (2026-11-28)
Context: Behaviour lives in consumer threads, Postgres, the Kubernetes API and
Prometheus polling, which a request/response front door cannot cover.
Decision: Pure logic goes through the rust-anything unit flow (record, diff,
gate). Service shells cut over whole, checked against the bus-level golden
recording in `app-cases/golden/`. Each service has an image selector in compose
and Helm, so one value flips it back to Python.
Consequences: Every milestone leaves a deployable mixed stack.

## ADR-003: Equivalence bar
Status: accepted (2026-11-28)
Decision:
- Wire JSON is parse-compatible in both directions, not byte-identical.
- Fingerprints, signatures and `sit-` / `appr-` / `ai-` id formats are
  byte-identical: they are keys in Postgres and in the console.
- `/ingest` accepts the same loose inputs Pydantic does (datetime forms,
  numeric strings), covered by recorded cases.
- The online z-score matches River exactly: same update order, same float results.
- Policy globs follow Python `fnmatch`, covered by recorded cases.
- IsolationForest and embeddings cannot match bit for bit. The bar is the
  `services/correlation/benchmark` scenarios and the same accept/reject outcome
  at the selector's 0.45 threshold.

## ADR-004: Drop Kafka, keep the sandbox rehearsal
Status: accepted (2026-11-28)
Context: Kafka has never been deployed. "Rehearse before applying" is a strong
part of the demo.
Decision: Redis Streams only. The sandbox is ported last, behind its flag.
Consequences: The sandbox needs rights to create namespaces, so it stays off in
the public deployment.

## ADR-005: Database schema is unchanged
Status: accepted (2026-11-28)
Decision: Seed the Rust migrations from `alembic upgrade head --sql` and compare
the resulting schemas.
Consequences: Python and Rust services can share one database during the port.

## ADR-006: Free ARM hosting is a hard constraint
Status: accepted (2026-11-28)
Context: The owner wants a fully free live deployment.
Decision: Target a single free ARM64 VM running k3s. All images build for arm64
and the whole stack has a memory budget, set from the measured baselines.
Consequences: The owner creates and verifies the cloud account; everything up to
that step is automated. Postgres, Redis and Prometheus are never public.

## ADR-007: Public visitors get a guided sandbox demo
Status: accepted (2026-11-28)
Decision: Visitors may break something and approve its fix only inside a
throwaway demo namespace, with rate limits and automatic reset. Everything else
needs the owner's login. LLM calls have global and per-visitor limits and fall
back to the template explainer.
Consequences: The caller-supplied identity gap (issues #59, #60) must be closed
before the stack is public.

## ADR-008: Measure before and after
Status: accepted (2026-11-28)
Decision: `harness/measure.py` records image size, idle and loaded memory,
ingest and correlation throughput, and cold start. Results live in
`baselines/`. Public claims quote only these numbers. End-to-end detection time
is set by scrape and window intervals, so it is not a headline.

## ADR-009: Built on PRs #78 and #79
Status: accepted (2026-11-28)
Context: Both pass CI. Merging them was left to the owner.
Decision: Branch `feat/rust-rewrite` from the head of #79, which contains #78.
Consequences: A squash merge of those PRs would require rebasing this branch.
The Docs page from #79 advertises an install script, CLI and hosted service
that do not exist; it must be rewritten before anything is public.

## ADR-010: Improvements are allowed during the port
Status: accepted (2026-11-28), narrows the faithful-port rule in ADR-003
Context: The owner: "if you think you can implement something in a better way,
you are free to do so."
Decision: The port may fix defects and improve design. Database keys, the schema
and bus message compatibility (ADR-003, ADR-005) stay, so mixed stacks keep
working. Every intentional behaviour difference is listed below with its reason,
and where a recorded case changes, in that unit's `known-diffs.jsonl`.
Consequences: "Matches Python" is a claim only for what the cases cover.

## Intentional differences so far (ADR-010)
- A timestamp without an offset is read as UTC. Python kept it naive, which
  could not be compared with offset-aware values.
- `/ingest` validates the whole batch before publishing. Python published the
  events ahead of a bad one and then failed.
- `/ingest` answers 422 for a bad event (Python: 500) and 503 when Redis is
  unavailable.
- Ingestion publishes a batch in one pipelined round trip.
- Consumers read in batches of 64. At-most-once acknowledges a batch before
  handling it, so a crash can lose that batch, not just one event.
- A consumer retries a failed publish instead of crashing.
- Deciding an approval or proposal is a single conditional update, so two
  deciders cannot both win.
- `memory` idempotency mode uses Redis, like `redis` mode.
- A runbook draft is validated without Pydantic's type coercion: `"2"` is not
  accepted where an integer is required; the model is asked to resubmit.
- Storage failures answer 503 instead of 500.
- RCA's embedding selector now runs. In the Python compose stack it was enabled
  but the image lacked the library, so ranking silently used rules only.
- With embedding selection configured and no model present, RCA refuses to start.
- Action always asks governance over HTTP. The in-process approval table, which
  nobody could approve, is gone (`GOVERNANCE_MODE` is ignored).
- A resource-limit or probe step with no container named patches the first one
  (the Python patch was rejected by the API server).
- Rolling back to a revision drops the old `pod-template-hash` label and
  replaces the pod template. Python merged it, so anything added since (such as
  resource limits) survived the rollback. Found on a real cluster.
- A quantity like `nan` is refused by the denylist.
- Configured for a real cluster but unable to reach one, action refuses to start.
- An unwritable audit record is retried, then logged, instead of crashing.
- The trained detector's forest is written in Rust. Its trees differ from
  scikit-learn's; on the five benchmark streams it is within two events of it.
  A joblib model saved by Python is not readable and is refitted.
- A human decision that lands as the wait ends is honoured. Python recorded the
  approval and still reported `aborted:timeout`.
- `handling` is a closed type ("normal" | "quiet"); Python accepted any string.

## ADR-011: The per-service switch is a compose override
Status: accepted (2026-11-28), refines ADR-002
Decision: `deploy/docker-compose.rust.yml` swaps ported services to Rust images
built by `deploy/Dockerfile.rust` (distroless; the binary is its own
healthcheck). Removing a block returns that service to Python.
Consequences: Helm has no equivalent switch yet.

## ADR-012: Storage is Postgres or memory
Status: accepted (2026-11-28)
Context: Every deployment uses Postgres; the Python file stores served local
development only.
Decision: Do not port the file backends. The Rust schema file is generated from
Alembic and applies with `IF NOT EXISTS`, so it is a no-op on an existing
database.
Consequences: `STORE_BACKEND=file` now means memory.

## ADR-013: Python is removed from master once the port is complete
Status: accepted (2026-11-28)
Context: The owner: back up the current main to another branch, then remove the
Python code from main after porting.
Decision: `python-legacy` holds master as it was (commit 17f4107). When every
service runs on Rust, the Python code and its tooling are deleted from master.
Consequences: Recorded cases stay; the scripts that produced them need
`python-legacy` to run.

## ADR-014: the explanation sees only the affected services' deploys
Status: accepted (2026-11-28)
Context: Like Python, the explainer put every recent deploy in the model's
prompt. In a live run it blamed a `meridian-gateway` deploy for a `demo-app`
incident.
Decision: Only deploys of services in the incident are sent. The ranking rules
already worked this way.
Consequences: A deploy of an upstream service is not mentioned either; adding
that needs a service topology.

## ADR-015: incident streams are delivered at least once by default
Status: accepted (2026-11-29). Issues #53 and #58.
Context: The options for at-least-once delivery, a dead-letter stream,
de-duplication and rebuilding the read model existed but were off, so a crash
could drop an incident or a remediation outcome, and a restarted console was
empty.
Decision: On by default for every stream except `telemetry.raw`. A lost sample
is replaced by the next scrape, and per-message acknowledgement would cost the
ingest rate. `INTELLIOPS_BUS_DELIVERY` still forces one mode everywhere. Action
claims each execution, so a redelivery after a crash is reported as
`interrupted:unknown` instead of running again.
Consequences: Correlation holds its open window in memory, so samples in a
window that has not closed are still lost if it crashes.

## ADR-016: the token decides who is acting
Status: accepted (2026-11-29). Issues #59 and #60.
Context: The actor came from the request body, so anyone holding the one shared
token could approve as anyone. The console had that token built in and put it in
stream URLs.
Decision: In token mode people and calling services have their own tokens, and a
request may name only its token's owner. The shared token reads. The console
takes a token at sign-in, keeps it for the tab, and reads streams with a header.
With auth off behaviour is unchanged: that mode is for development only.
Consequences: Tokens are static and every service holds the list that verifies
them, so a compromised service could use another's. Real identity (OIDC, signed
claims) would be the next step. Deployments using token mode must add the new
settings, or nobody can approve.

## ADR-017: an outcome says whether health was measured
Status: accepted (2026-11-29).
Context: Without a health check (`HEALTH_CHECK_MODE=always`, the compose
default) every remediation ends `healthy`, and the console reported that as
"verified recovered" while the target was still broken.
Decision: Outcomes carry `verified`, set only when the health check looked at the
target. The console claims recovery only then, and otherwise says it was not
verified.
Consequences: `health_after` keeps its values, so metrics such as success rate
still count assumed successes; the console words them as "ended healthy".

