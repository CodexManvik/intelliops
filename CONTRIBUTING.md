# Contributing

This is a one-person project, so there is no formal process. Issues and small pull requests are welcome; for anything large, open an issue first so we can agree on the direction.

## Build and check

Requires a recent stable Rust toolchain (the workspace sets `rust-version = "1.97"` and edition 2024).

```bash
cargo fmt --all --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
```

`make check` runs those three. These are the same commands CI runs. Some tests are skipped unless you opt in (a Postgres URL, a kube context, the embedding model files); see the "Test suite & CI" section of the [README](README.md).

Frontend (`frontend/`): `npm ci && npm run lint && npm run build`.

Running the whole stack: `make demo` (see the README Quickstart). It needs Docker.

## Ground rules

- Service code does not use `unwrap`/`expect` (they are clippy-warned and CI runs with `-D warnings`).
- Remediation actions stay a closed `enum`. Do not add a way to express an action from free text.
- Behaviour that was recorded from the original implementation lives in `testdata/`. If you change it on purpose, say so in [docs/rust/DECISIONS.md](docs/rust/DECISIONS.md).
- Docs state only what was run or read. If you cannot measure something, say "not measured".
- Do not commit `.env` files or real credentials. Demo values in `deploy/` are labelled as such.

## Commits

Small commits with a message that says why. CI must pass before merge.
