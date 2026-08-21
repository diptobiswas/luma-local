#!/bin/bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_root"

if [[ ! -x .venv/bin/python ]]; then
  echo "Preparing Luma's local photo engine…"
  python3 -m venv .venv
fi

if ! .venv/bin/python -c 'import fastapi, rawpy, PIL, uvicorn' >/dev/null 2>&1; then
  .venv/bin/python -m pip install -r requirements.txt
fi

if [[ ! -d node_modules ]]; then
  echo "Preparing Luma's editing workspace…"
  npm install
fi

backend_pid=""
frontend_pid=""

stop_luma() {
  [[ -z "$frontend_pid" ]] || kill "$frontend_pid" 2>/dev/null || true
  [[ -z "$backend_pid" ]] || kill "$backend_pid" 2>/dev/null || true
}
trap stop_luma EXIT INT TERM

mkdir -p work
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8765 >work/luma-backend.log 2>&1 &
backend_pid=$!

for _ in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:8765/api/health >/dev/null 2>&1; then
    break
  fi
  if ! kill -0 "$backend_pid" 2>/dev/null; then
    echo "Luma's photo engine could not start. See work/luma-backend.log."
    exit 1
  fi
  sleep 0.25
done

npm run dev >work/luma-frontend.log 2>&1 &
frontend_pid=$!

for _ in $(seq 1 120); do
  if curl -fsS http://localhost:3000 >/dev/null 2>&1; then
    echo "Luma is ready at http://localhost:3000"
    if [[ "${LUMA_OPEN_BROWSER:-0}" == "1" ]]; then
      open http://localhost:3000
    fi
    wait "$frontend_pid"
    exit $?
  fi
  if ! kill -0 "$frontend_pid" 2>/dev/null; then
    echo "Luma's editing workspace could not start. See work/luma-frontend.log."
    exit 1
  fi
  sleep 0.25
done

echo "Luma took too long to start. See work/luma-frontend.log."
exit 1
