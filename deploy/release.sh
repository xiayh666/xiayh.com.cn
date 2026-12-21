#!/usr/bin/env bash
set -euo pipefail
umask 077
test -s .env && test -d data || { echo "Check DEPLOY_PATH, .env and data" >&2; exit 1; }
export SITE_VERSION="$1"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export DOCKER_CONFIG="$work"
IFS= read -r token
cat > "$work/compose.yml"
printf '%s\n' "$token" | docker login ghcr.io -u "$2" --password-stdin
unset token
compose=(docker compose -p xiayhcomcn --project-directory "$PWD" -f "$work/compose.yml")
"${compose[@]}" pull
"${compose[@]}" up -d --no-build --wait --wait-timeout 150
curl -fsS --retry 3 --retry-connrefused http://127.0.0.1:8081/api/health
