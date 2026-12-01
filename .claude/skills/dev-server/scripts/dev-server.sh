#!/usr/bin/env bash
# Starts / stops the O2S dev servers in the background and waits until they answer.
#   dev-server.sh start [frontend|backend|all] [--api <url>] [--port <n>]
#   dev-server.sh stop  [frontend|backend|all]
#   dev-server.sh status
#   dev-server.sh logs  [frontend|backend] [lines]
# Frontend: Next.js (npm run dev) on port 3000. Backend: dotnet run --project O2S on port 5299.
# A server that already answers is left as it is. Logs and pid files: $O2S_DEV_DIR (default /tmp/o2s-dev).
set -uo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FRONTEND_DIR="$(cd "$SKILL_DIR/../../.." && pwd)"
BACKEND_DIR="${O2S_BACKEND_DIR:-$(cd "$FRONTEND_DIR/.." && pwd)/O2S-backend}"
STATE_DIR="${O2S_DEV_DIR:-/tmp/o2s-dev}"
FRONTEND_PORT=3000
BACKEND_PORT=5299
API_URL=""
mkdir -p "$STATE_DIR"

cmd="${1:-status}"; shift || true
target="all"
if [[ "${1:-}" =~ ^(frontend|backend|all)$ ]]; then target="$1"; shift; fi
while [[ $# -gt 0 ]]; do
  case "$1" in
    --api) API_URL="$2"; shift 2 ;;
    --port) FRONTEND_PORT="$2"; shift 2 ;;
    *) [[ "$cmd" == "logs" ]] && break; echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

answers() { curl -s -o /dev/null -m 5 -w "%{http_code}" "$1" 2>/dev/null | grep -qv '^000$'; }

wait_for() { # name url seconds log
  local i
  for ((i = 0; i < $3; i += 2)); do
    if answers "$2"; then echo "$1 ready: $2"; return 0; fi
    if [[ -f "$STATE_DIR/$1.pid" ]] && ! kill -0 "$(cat "$STATE_DIR/$1.pid")" 2>/dev/null; then
      echo "$1 exited while starting. Last lines of $4:" >&2; tail -n 30 "$4" >&2; return 1
    fi
    sleep 2
  done
  echo "$1 did not answer within $3 s. Last lines of $4:" >&2; tail -n 30 "$4" >&2; return 1
}

start_backend() {
  local url="http://localhost:$BACKEND_PORT" log="$STATE_DIR/backend.log"
  if answers "$url/health"; then echo "backend already running: $url"; return 0; fi
  if ! command -v dotnet >/dev/null; then
    echo "backend skipped: no .NET SDK here. Use --api <url> for a deployed API (e.g. http://o2s.runasp.net)," >&2
    echo "or preview the UI with mocked API answers (scripts/preview.js)." >&2
    return 2
  fi
  [[ -d "$BACKEND_DIR/O2S" ]] || { echo "backend skipped: $BACKEND_DIR/O2S not found" >&2; return 1; }
  # exec: the subshell becomes the server, with every output in the log (nothing keeps the caller's pipe open).
  (cd "$BACKEND_DIR" && exec nohup dotnet run --project O2S --urls "$url" >"$log" 2>&1 </dev/null) &
  echo $! >"$STATE_DIR/backend.pid"
  wait_for backend "$url/health" 240 "$log"
}

start_frontend() {
  local url="http://localhost:$FRONTEND_PORT" log="$STATE_DIR/frontend.log"
  if answers "$url/sign-in"; then echo "frontend already running: $url"; return 0; fi
  [[ -d "$FRONTEND_DIR/node_modules" ]] || (cd "$FRONTEND_DIR" && npm install --no-audit --no-fund >"$STATE_DIR/npm-install.log" 2>&1) \
    || { echo "npm install failed, see $STATE_DIR/npm-install.log" >&2; return 1; }
  local env=()
  [[ -n "$API_URL" ]] && env=(NEXT_PUBLIC_API_URL="$API_URL")
  (cd "$FRONTEND_DIR" && exec env "${env[@]}" nohup npm run dev -- -p "$FRONTEND_PORT" >"$log" 2>&1 </dev/null) &
  echo $! >"$STATE_DIR/frontend.pid"
  wait_for frontend "$url/sign-in" 240 "$log" || return 1
  echo "API: ${API_URL:-NEXT_PUBLIC_API_URL from .env / .env.local}. Log: $log"
}

stop_one() { # name port
  local stopped=0
  if [[ -f "$STATE_DIR/$1.pid" ]]; then
    pkill -P "$(cat "$STATE_DIR/$1.pid")" 2>/dev/null; kill "$(cat "$STATE_DIR/$1.pid")" 2>/dev/null && stopped=1
    rm -f "$STATE_DIR/$1.pid"
  fi
  # Whatever still listens on the port (next-server / the O2S process are children of the started command).
  local pids; pids="$(lsof -ti tcp:"$2" -sTCP:LISTEN 2>/dev/null || fuser "$2"/tcp 2>/dev/null || true)"
  [[ -n "$pids" ]] && kill $pids 2>/dev/null && stopped=1
  [[ $stopped == 1 ]] && echo "$1 stopped" || echo "$1 was not running"
}

status_one() { # name url
  if answers "$2"; then echo "$1: running ($2)"; else echo "$1: not running"; fi
}

case "$cmd" in
  start)
    rc=0
    if [[ "$target" == backend || ( "$target" == all && -z "$API_URL" ) ]]; then
      start_backend; code=$?
      # 2 = no .NET SDK: a failure only when the backend itself was asked for.
      if [[ $code == 1 || ( $code == 2 && "$target" == backend ) ]]; then rc=1; fi
    fi
    if [[ "$target" != backend ]]; then start_frontend || rc=1; fi
    exit $rc ;;
  stop)
    [[ "$target" != backend ]] && stop_one frontend "$FRONTEND_PORT"
    [[ "$target" != frontend ]] && stop_one backend "$BACKEND_PORT"
    exit 0 ;;
  status)
    status_one frontend "http://localhost:$FRONTEND_PORT/sign-in"
    status_one backend "http://localhost:$BACKEND_PORT/health" ;;
  logs)
    name="$target"; [[ "$name" == all ]] && name=frontend
    tail -n "${1:-60}" "$STATE_DIR/$name.log" ;;
  *) sed -n '2,8p' "$0"; exit 2 ;;
esac
