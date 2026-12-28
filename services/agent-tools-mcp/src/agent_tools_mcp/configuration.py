"""Local configuration diagnostics for the allowlisted settings page."""

import os

from starlette.requests import Request
from starlette.responses import JSONResponse

SETTING_KEYS = (
    "AGENT_API_URL",
    "OBSERVABILITY_ENABLED",
    "OTEL_EXPORTER_OTLP_ENDPOINT",
)


async def debug_configuration(_request: Request) -> JSONResponse:
    return JSONResponse(
        {
            "service": "Agent Tools MCP",
            "settings": [
                {"key": key, "value": os.getenv(key, "").strip() or "Not set"}
                for key in SETTING_KEYS
            ],
            "secrets": [],
        }
    )
