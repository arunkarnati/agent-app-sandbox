.DEFAULT_GOAL := help

# Paths are relative to the repo root; use make -C when calling from elsewhere.
WEB_DIR := apps/web
AGENT_API_DIR := services/agent-api
MCP_DIR := services/agent-tools-mcp
LISTING_DATA_DIR := packages/listing-data

# Run these actions even if a file or directory has the same name.
.PHONY: help setup web agent-api mcp check

help:
	@printf '%s\n' \
	  'make setup      Install locked dependencies and create missing env files' \
	  'make web        Start the web app and dashboard' \
	  'make agent-api  Start the Agent API' \
	  'make mcp        Start the Agent Tools MCP service' \
	  'make check      Run all code-quality checks'

# Each recipe line gets its own shell, so cd and its command must stay together.
setup:
	pnpm --dir "$(WEB_DIR)" install --frozen-lockfile
	cd "$(LISTING_DATA_DIR)" && uv sync --locked
	cd "$(AGENT_API_DIR)" && uv sync --locked
	cd "$(MCP_DIR)" && uv sync --locked
	@# Preserve local credentials and settings when setup is rerun.
	test -e "$(WEB_DIR)/.env.local" || cp "$(WEB_DIR)/.env.example" "$(WEB_DIR)/.env.local"
	test -e "$(AGENT_API_DIR)/.env" || cp "$(AGENT_API_DIR)/.env.example" "$(AGENT_API_DIR)/.env"
	test -e "$(MCP_DIR)/.env" || cp "$(MCP_DIR)/.env.example" "$(MCP_DIR)/.env"

web:
	pnpm --dir "$(WEB_DIR)" dev --hostname 127.0.0.1

# Service launchers own .env loading and clear inherited application settings.
agent-api:
	"./$(AGENT_API_DIR)/run-service.sh"

mcp:
	"./$(MCP_DIR)/run-service.sh"

check:
	pnpm --dir "$(WEB_DIR)" lint
	pnpm --dir "$(WEB_DIR)" typecheck
	pnpm --dir "$(WEB_DIR)" format:check
	cd "$(AGENT_API_DIR)" && uv run ruff check .
	cd "$(AGENT_API_DIR)" && uv run ruff format --check .
	cd "$(AGENT_API_DIR)" && uv run python -m unittest discover -s tests
	cd "$(LISTING_DATA_DIR)" && uv run ruff check .
	cd "$(LISTING_DATA_DIR)" && uv run ruff format --check .
	cd "$(LISTING_DATA_DIR)" && uv run python -m unittest discover -s tests
	cd "$(MCP_DIR)" && uv run ruff check .
	cd "$(MCP_DIR)" && uv run ruff format --check .
	cd "$(MCP_DIR)" && uv run python -m unittest discover -s tests
