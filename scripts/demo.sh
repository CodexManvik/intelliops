#!/usr/bin/env bash
# Bring the platform up on Docker Compose and point the console at it in live mode.
#
#   scripts/demo.sh                 build the images locally (first build compiles the
#                                   whole Rust workspace and takes several minutes)
#   IMAGE_TAG=<sha> scripts/demo.sh --prebuilt
#                                   pull CI-published images from GHCR instead
#                                   (see deploy/docker-compose.prebuilt.yml)
#   scripts/demo.sh --no-console    start the backend only; skip the npm dev server
#
# Prereqs: Docker with Compose 2.24+, and Node + npm for the console.
set -euo pipefail
cd "$(dirname "$0")/.."

prebuilt=0
console=1
for arg in "$@"; do
  case "$arg" in
    --prebuilt) prebuilt=1 ;;
    --no-console) console=0 ;;
    -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

command -v docker >/dev/null || { echo "docker is not installed" >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "the Docker daemon is not running" >&2; exit 1; }

# Copy the env examples once; never overwrite a file you already edited.
[ -f deploy/.env ] || cp deploy/.env.example deploy/.env
if [ ! -f frontend/.env.local ]; then
  cp frontend/.env.example frontend/.env.local
fi
# Default to live mode (the example ships VITE_DATA_MODE=mock).
sed -i.bak 's/^VITE_DATA_MODE=.*/VITE_DATA_MODE=live/' frontend/.env.local && rm -f frontend/.env.local.bak

files=(-f deploy/docker-compose.yml)
up=(up -d --build --wait --wait-timeout 600)
if [ "$prebuilt" = 1 ]; then
  : "${IMAGE_TAG:?set IMAGE_TAG to a commit SHA that CI published to GHCR}"
  files+=(-f deploy/docker-compose.prebuilt.yml)
  up=(up -d --no-build --wait --wait-timeout 600)
fi

docker compose "${files[@]}" "${up[@]}"
echo "Backend is up. Read service: http://localhost:8007  Grafana: http://localhost:3000"
echo "Break something:  ./scripts/chaos.sh   Reset:  ./scripts/reset.sh   Stop:  docker compose -f deploy/docker-compose.yml down"

if [ "$console" = 1 ]; then
  command -v npm >/dev/null || { echo "npm not found; backend is running, skipping the console" >&2; exit 0; }
  cd frontend
  [ -d node_modules ] || npm install
  echo "Console: http://localhost:5173 (live mode)"
  exec npm run dev
fi
