"""MCP server for the sandbox's agent-facing tool groups."""

import uvicorn

from agent_tools_mcp.observability import (
    configure_observability,
    shutdown_observability,
)
from agent_tools_mcp.server import create_app


def main() -> None:
    """Serve MCP clients over Streamable HTTP on the local machine."""
    app = create_app()
    tracer_provider = configure_observability(app)
    try:
        uvicorn.run(app, host="127.0.0.1", port=8000)
    finally:
        shutdown_observability(tracer_provider)
