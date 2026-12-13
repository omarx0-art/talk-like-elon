#!/usr/bin/env bash
# Start the FastAPI service inside the Codespace and wait until /health answers.
# Used by demo_codespace.bat, but it also works by hand:
#   bash scripts/start_api.sh
set -u

cd "$(dirname "$0")/.."

if curl -sf -m 3 http://127.0.0.1:8000/health >/dev/null 2>&1; then
  echo "API already running on port 8000."
  exit 0
fi

echo "Starting uvicorn on port 8000 (first start also downloads the GGUF)..."
nohup python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 >/tmp/uvicorn.log 2>&1 &

for _ in $(seq 1 100); do
  if curl -sf -m 3 http://127.0.0.1:8000/health >/dev/null 2>&1; then
    echo "API ready:"
    curl -s -m 5 http://127.0.0.1:8000/health
    echo
    exit 0
  fi
  sleep 3
done

echo "API did not start in time. Last log lines:"
tail -20 /tmp/uvicorn.log
exit 1
