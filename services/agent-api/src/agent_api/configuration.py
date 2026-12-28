"""Local configuration diagnostics for the allowlisted settings page."""

import os

from fastapi import APIRouter

router = APIRouter()

SETTING_KEYS = (
    "OBSERVABILITY_ENABLED",
    "OBSERVABILITY_CAPTURE_CONTENT",
    "OTEL_EXPORTER_OTLP_ENDPOINT",
    "LANGSMITH_OTEL_TRACES_ENDPOINT",
    "LANGSMITH_AGENT_ID",
    "LANGSMITH_AGENT_ENVIRONMENT",
)
SECRET_KEYS = ("GOOGLE_API_KEY", "LANGSMITH_API_KEY")


@router.get("/debug/configuration")
async def debug_configuration() -> dict[str, object]:
    return {
        "service": "Agent API",
        "settings": [
            {"key": key, "value": os.getenv(key, "").strip() or "Not set"}
            for key in SETTING_KEYS
        ],
        "secrets": [
            {"key": key, "configured": bool(os.getenv(key, "").strip())}
            for key in SECRET_KEYS
        ],
    }
