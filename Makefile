.PHONY: demo demo-prebuilt demo-down check

# Build and start the whole stack in Docker, then the console in live mode.
demo:
	bash scripts/demo.sh

# Same, but pull CI-published images: make demo-prebuilt IMAGE_TAG=<commit sha>
demo-prebuilt:
	bash scripts/demo.sh --prebuilt

demo-down:
	docker compose -f deploy/docker-compose.yml down

check:
	cargo fmt --all --check
	cargo clippy --locked --all-targets -- -D warnings
	cargo test --locked
