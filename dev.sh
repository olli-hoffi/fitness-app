#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
.venv/bin/python -m uvicorn api.main:app --port 8040 --reload &
API_PID=$!
trap "kill $API_PID" EXIT
cd web && npm run dev
