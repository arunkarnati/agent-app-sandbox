#!/usr/bin/env bash
set -euo pipefail

# Use service-owned settings for dashboard and standalone launches alike.
SERVICE_DIRECTORY="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SERVICE_DIRECTORY"

if [[ ! -f .env ]]; then
  printf '%s\n' \
    'Missing services/agent-tools-mcp/.env.' \
    'From the repository root, run: cp services/agent-tools-mcp/.env.example services/agent-tools-mcp/.env' \
    'Or from this directory, run: cp .env.example .env' >&2
  exit 1
fi

unset AGENT_API_URL OBSERVABILITY_ENABLED UV_ENV_FILE UV_NO_ENV_FILE
while IFS= read -r variable_name; do
  if [[ "$variable_name" == OTEL_* ]]; then
    unset "$variable_name"
  fi
done < <(compgen -e)

exec uv run --env-file .env agent-stack-sandbox-agent-tools-mcp
