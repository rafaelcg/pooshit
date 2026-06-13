#!/usr/bin/env bash
# E2E smoke: platform subdomain routing (deploy → *.pooshit.dev → deploy-proxy → Railway).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=smoke-teardown.sh
source "$ROOT/scripts/smoke-teardown.sh"
SMOKE_DIR="${POOSHIT_SMOKE_DIR:-$(mktemp -d)}"
PASS=0
FAIL=0

cleanup() {
  teardown_pooshit_dir "$SMOKE_DIR"
  if [[ -z "${POOSHIT_SMOKE_DIR:-}" ]]; then
    rm -rf "$SMOKE_DIR"
  fi
}
trap cleanup EXIT

green() { printf '\033[0;32m✓\033[0m %s\n' "$*"; }
red() { printf '\033[0;31m✗\033[0m %s\n' "$*"; }

run_test() {
  local name="$1"
  shift
  if "$@"; then
    green "$name"
    PASS=$((PASS + 1))
  else
    red "$name"
    FAIL=$((FAIL + 1))
  fi
}

extract_slug() {
  local deploy_out="$1"
  echo "$deploy_out" | grep -Eo 'https://[a-z0-9-]+\.pooshit\.dev' | head -1 | sed 's|https://||;s|\.pooshit\.dev||'
}

test_subdomain_serves_content() {
  local marker deploy_out slug url i body
  marker="pooshit custom domain e2e $(date +%s)"
  mkdir -p "$SMOKE_DIR"
  rm -rf "$SMOKE_DIR/.pooshit" "$SMOKE_DIR/index.html"
  echo "<h1>${marker}</h1>" > "$SMOKE_DIR/index.html"

  deploy_out="$(cd "$SMOKE_DIR" && npx --yes pooshit@latest 2>&1)" || true
  echo "$deploy_out" > /tmp/pooshit-custom-domain.out

  if echo "$deploy_out" | grep -qiE '429|rate limit'; then
    echo "Rate limited — run ./scripts/cleanup-test-deploys.sh and retry" >&2
    return 1
  fi

  slug="$(extract_slug "$deploy_out")"
  if [[ -z "$slug" ]]; then
    echo "Failed to extract slug from CLI output (see /tmp/pooshit-custom-domain.out)" >&2
    return 1
  fi

  url="https://${slug}.pooshit.dev"
  for i in $(seq 1 30); do
    body="$(curl -sf --max-time 15 "$url" 2>/dev/null)" && echo "$body" | grep -q "$marker" && return 0
    sleep 5
  done

  echo "Timed out waiting for ${url} to serve marker (see /tmp/pooshit-custom-domain.out)" >&2
  return 1
}

test_api_subdomain_health() {
  curl -sf "https://api.pooshit.dev/health" | grep -q '"ok":true'
}

test_invalid_slug_404() {
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "https://ab.pooshit.dev")"
  [[ "$code" == "404" ]]
}

test_www_redirect() {
  curl -sI --max-time 15 "https://www.pooshit.dev" | grep -qiE '^location:.*pooshit\.dev'
}

echo "Pooshit custom domain E2E (platform subdomain routing)"
echo "Using smoke dir: $SMOKE_DIR"
echo

run_test "Deploy URL serves content over HTTPS" test_subdomain_serves_content
run_test "api.pooshit.dev health (not deploy-proxy)" test_api_subdomain_health
run_test "Invalid slug returns 404" test_invalid_slug_404
run_test "www.pooshit.dev redirects to apex" test_www_redirect

echo
echo "Results: ${PASS} passed, ${FAIL} failed"
exit "$FAIL"
