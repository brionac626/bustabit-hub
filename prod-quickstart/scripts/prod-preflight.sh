#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
QUICKSTART_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
COMPOSE_FILE="${QUICKSTART_DIR}/docker-compose.prod.yml"

ENV_FILE=""
LIVE_URL=""
LIVE_ONLY=false
ALLOW_LOCAL=false
MIN_CHAIN=1000

usage() {
  cat <<'EOF'
Usage: prod-preflight.sh [options] [env-file]

Options:
  --env-file <path>   Path to .env.prod file (or pass as positional argument)
  --live-url <url>    Base URL to run live /healthz, /readyz, chain & zero-leak checks
  --live-only         Skip static env-file and compose checks; run live probes only
  --min-chain <N>     Minimum remaining unused hashes required on live check (default: 1000)
  --allow-local       Allow localhost / 127.0.0.1 / example.com in DOMAIN check
  -h, --help          Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --env-file)
      ENV_FILE="${2:-}"
      shift 2
      ;;
    --live-url)
      LIVE_URL="${2:-}"
      shift 2
      ;;
    --live-only)
      LIVE_ONLY=true
      shift
      ;;
    --min-chain)
      MIN_CHAIN="${2:-}"
      shift 2
      ;;
    --allow-local)
      ALLOW_LOCAL=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    -*)
      echo "[ERROR] Unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
    *)
      if [[ -z "$ENV_FILE" ]]; then
        ENV_FILE="$1"
        shift
      else
        echo "[ERROR] Unexpected positional argument: $1" >&2
        exit 2
      fi
      ;;
  esac
done

PASS_COUNT=0
FAIL_COUNT=0

pass() {
  echo "[PASS] $1"
  PASS_COUNT=$((PASS_COUNT + 1))
}

fail() {
  echo "[FAIL] $1" >&2
  FAIL_COUNT=$((FAIL_COUNT + 1))
}

# Safe KEY=VALUE loader without executing shell code.
declare -A ENV_MAP=()
load_env_file() {
  local file="$1"
  while IFS= read -r raw_line || [[ -n "$raw_line" ]]; do
    local line="${raw_line%$'\r'}"
    line="${line#"${line%%[![:space:]]*}"}"
    [[ -z "$line" || "$line" == \#* ]] && continue
    if [[ "$line" == *"="* ]]; then
      local key="${line%%=*}"
      local val="${line#*=}"
      key="${key%"${key##*[![:space:]]}"}"
      if [[ ( "$val" == \"*\" && "$val" == *\" ) || ( "$val" == \'*\' && "$val" == *\' ) ]]; then
        val="${val:1:${#val}-2}"
      fi
      ENV_MAP["$key"]="$val"
    fi
  done < "$file"
}

if [[ "$LIVE_ONLY" == false ]]; then
  if [[ -z "$ENV_FILE" ]]; then
    echo "[ERROR] Provide an env file (e.g. ./scripts/prod-preflight.sh .env.prod) or use --live-only" >&2
    exit 2
  fi
  if [[ ! -f "$ENV_FILE" ]]; then
    echo "[ERROR] Env file not found: $ENV_FILE" >&2
    exit 1
  fi

  load_env_file "$ENV_FILE"

  required_vars=(
    DOMAIN
    ACME_EMAIL
    POSTGRES_USER
    POSTGRES_PASSWORD
    POSTGRES_DB
    REDIS_PASSWORD
    JWT_SECRET
    PAYMENT_MODE
    PAYMENT_API_KEY
    PAYMENT_WEBHOOK_SECRET
    AUTO_SEED_CHAIN
    BOTS_ENABLED
    BOTS_COUNT
    GRAFANA_ADMIN_PASSWORD
    MIN_HASH_CHAIN_REMAINING
  )

  for key in "${required_vars[@]}"; do
    val="${ENV_MAP[$key]:-}"
    if [[ -z "$val" ]]; then
      fail "Missing required variable: ${key}"
    else
      pass "Variable present: ${key}"
    fi
  done

  for key in "${!ENV_MAP[@]}"; do
    val="${ENV_MAP[$key]}"
    if [[ "$val" == *"CHANGE_ME"* ]]; then
      fail "Placeholder 'CHANGE_ME' detected in ${key}"
    fi
    if [[ "$val" == *"bustabit-demo-"* ]]; then
      fail "Demo credential 'bustabit-demo-' detected in ${key}"
    fi
  done

  secret_vars=(
    POSTGRES_PASSWORD
    REDIS_PASSWORD
    JWT_SECRET
    PAYMENT_WEBHOOK_SECRET
    GRAFANA_ADMIN_PASSWORD
  )
  for key in "${secret_vars[@]}"; do
    val="${ENV_MAP[$key]:-}"
    if [[ ${#val} -lt 16 ]]; then
      fail "Secret ${key} is shorter than 16 characters (len=${#val})"
    else
      pass "Secret length OK: ${key}"
    fi
  done

  domain="${ENV_MAP[DOMAIN]:-}"
  if [[ "$ALLOW_LOCAL" == false ]]; then
    case "$domain" in
      localhost|127.0.0.1|*.example.com|example.com)
        fail "DOMAIN '${domain}' is a local/example placeholder (pass --allow-local to override)"
        ;;
      *)
        if [[ -n "$domain" ]]; then
          pass "DOMAIN check OK: ${domain}"
        fi
        ;;
    esac
  fi

  [[ "${ENV_MAP[PAYMENT_MODE]:-}" == "live" ]] \
    && pass "PAYMENT_MODE=live" \
    || fail "PAYMENT_MODE must be 'live' (got '${ENV_MAP[PAYMENT_MODE]:-}')"

  [[ "${ENV_MAP[AUTO_SEED_CHAIN]:-}" == "false" ]] \
    && pass "AUTO_SEED_CHAIN=false" \
    || fail "AUTO_SEED_CHAIN must be 'false' in production (got '${ENV_MAP[AUTO_SEED_CHAIN]:-}')"

  [[ "${ENV_MAP[BOTS_ENABLED]:-}" == "false" ]] \
    && pass "BOTS_ENABLED=false" \
    || fail "BOTS_ENABLED must be 'false' in production (got '${ENV_MAP[BOTS_ENABLED]:-}')"

  [[ "${ENV_MAP[BOTS_COUNT]:-}" == "0" ]] \
    && pass "BOTS_COUNT=0" \
    || fail "BOTS_COUNT must be '0' in production (got '${ENV_MAP[BOTS_COUNT]:-}')"

  if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    pass "Docker and docker compose CLI available"
    if docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" config --quiet >/dev/null 2>&1; then
      pass "docker-compose.prod.yml syntax & interpolation OK"
    else
      fail "docker-compose.prod.yml config validation failed"
    fi
  else
    fail "docker / docker compose CLI not found"
  fi
fi

if [[ -n "$LIVE_URL" ]]; then
  LIVE_URL="${LIVE_URL%/}"
  echo "==> Running live probes against ${LIVE_URL}"

  if command -v node >/dev/null 2>&1; then
    if node --input-type=module -e '
const base = process.argv[1];
const minChain = Number(process.argv[2]);

const hRes = await fetch(`${base}/healthz`);
if (!hRes.ok) throw new Error(`/healthz HTTP ${hRes.status}`);
const h = await hRes.json();
console.log(`[PASS] Live /healthz OK (milestone=${h.milestone}, go=${h.goVersion})`);

const rRes = await fetch(`${base}/readyz`);
if (!rRes.ok) throw new Error(`/readyz HTTP ${rRes.status}`);
const r = await rRes.json();
if (r.status !== "ready") throw new Error(`/readyz status=${r.status}`);
console.log(`[PASS] Live /readyz OK (status=${r.status})`);

const cRes = await fetch(`${base}/api/v1/fairness/chain`);
if (!cRes.ok) throw new Error(`/api/v1/fairness/chain HTTP ${cRes.status}`);
const chain = await cRes.json();
const remaining = Number(chain.chainLength) - Number(chain.currentRoundId);
if (remaining < minChain) {
  throw new Error(`Hash chain remaining ${remaining} < required ${minChain}`);
}
console.log(`[PASS] Hash chain remaining=${remaining} (>= ${minChain})`);

if (Number(chain.currentRoundId) >= 1) {
  const curRes = await fetch(`${base}/api/v1/rounds/${chain.currentRoundId}`);
  if (!curRes.ok) throw new Error(`/api/v1/rounds/${chain.currentRoundId} HTTP ${curRes.status}`);
  const cur = await curRes.json();
  if ((cur.state === "WAITING" || cur.state === "RUNNING") && (cur.gameHash || cur.crashPointX100)) {
    throw new Error(`ZERO-LEAK VIOLATION on round #${cur.roundId} (${cur.state})`);
  }
  console.log(`[PASS] Active round #${cur.roundId} (${cur.state}) zero-leak verified`);
}
' "$LIVE_URL" "$MIN_CHAIN"; then
      PASS_COUNT=$((PASS_COUNT + 1))
    else
      fail "Live probes against ${LIVE_URL} failed"
    fi
  else
    fail "node is required for live JSON probes"
  fi
fi

echo "==> Preflight summary: ${PASS_COUNT} passed, ${FAIL_COUNT} failed"
if [[ "$FAIL_COUNT" -ne 0 ]]; then
  exit 1
fi
