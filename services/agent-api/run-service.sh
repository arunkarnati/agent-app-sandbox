#!/usr/bin/env bash
set -euo pipefail

# Keep this service's project and .env as the source of truth, regardless of
# whether the dashboard or an IDE started the process.
SERVICE_DIRECTORY="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SERVICE_DIRECTORY"

if [[ ! -f .env ]]; then
  printf '%s\n' \
    'Missing services/agent-api/.env.' \
    'From the repository root, run:' \
    '  cp services/agent-api/.env.example services/agent-api/.env' \
    'Then set GOOGLE_API_KEY in services/agent-api/.env before model requests.' >&2
  exit 1
fi

# The web dashboard and IDE can pass application settings to child processes.
# Clear Agent API and OpenTelemetry settings so this service's .env decides them.
unset GOOGLE_API_KEY OBSERVABILITY_ENABLED OBSERVABILITY_CAPTURE_CONTENT
unset LANGSMITH_OTEL_TRACES_ENDPOINT LANGSMITH_API_KEY
unset LANGSMITH_AGENT_ID LANGSMITH_AGENT_ENVIRONMENT
unset UV_ENV_FILE UV_NO_ENV_FILE
while IFS= read -r variable_name; do
  if [[ "$variable_name" == OTEL_* ]]; then
    unset "$variable_name"
  fi
done < <(compgen -e)

exec uv run --env-file .env agent-stack-sandbox-agent-api
