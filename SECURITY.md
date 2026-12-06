# Security

IntelliOps is a portfolio and learning project maintained by one person. It has not had an external security review and has not been run in production. Treat it accordingly.

## Reporting a problem

Please do not open a public issue for a vulnerability. Use GitHub's private vulnerability reporting on this repository (Security tab, "Report a vulnerability") if it is enabled for you. If it is not, open an issue that says only that you have a security report and ask for a private channel, without details. There is no response-time commitment.

## Defaults you should know about

These are deliberate demo settings, documented elsewhere in the repo, and the main things to change before exposing the stack to anyone else:

- **Authentication is off by default** (`INTELLIOPS_AUTH_MODE=off`). Turn on `token` mode for anything shared. See [docs/OPERATIONS.md](docs/OPERATIONS.md).
- **Demo credentials are public.** The Postgres password (`intelliops`), the Grafana admin login (`admin`/`admin`, anonymous viewing on) and the tokens in `deploy/docker-compose.auth.yml` are for a local demo only.
- **The demo and Meridian apps expose fault-injection endpoints** (`/break`, `/admin/fault`) by design. They are not production endpoints.
- **Compose publishes service ports on all interfaces**, except Redis and Postgres, which bind to `127.0.0.1`.

## What the design does enforce

- Remediation actions are a closed Rust `enum`, and `action` calls `governance` synchronously before acting; an unreachable or timed-out governance service means no action. Details: [architectural.md](architectural.md) (ADR-003, ADR-010).
- CI runs `cargo audit` and `npm audit` on every PR ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)), and the service images run unprivileged on a distroless base.

These are design properties checked by tests and CI, not a security guarantee.
