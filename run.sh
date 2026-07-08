#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
[ -d web/dist ] || (cd web && npm run build)
exec .venv/bin/python -m uvicorn api.main:app --port 8040
