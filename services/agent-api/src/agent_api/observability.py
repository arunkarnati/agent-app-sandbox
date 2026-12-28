"""Optional OpenTelemetry setup for the local agent API process."""

import logging
import os
import socket
from typing import Any
from urllib.parse import urlsplit

from fastapi import FastAPI
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from pydantic_ai import Agent, InstrumentationSettings

from agent_api.agent_catalog import AGENT_ROUTES

logger = logging.getLogger(__name__)


def local_otlp_receiver_available() -> bool:
    """Avoid installing a local exporter when loopback Jaeger is not listening."""
    endpoint = (
        os.getenv("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", "").strip()
        or os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://localhost:4318").strip()
    )
    try:
        parsed_endpoint = urlsplit(endpoint)
        host = parsed_endpoint.hostname
        port = parsed_endpoint.port or (
            443 if parsed_endpoint.scheme == "https" else 80
        )
    except ValueError:
        return True

    is_loopback_host = host is not None and host.rstrip(".").lower() in {
        "localhost",
        "127.0.0.1",
        "::1",
    }
    if not is_loopback_host:
        return True
    try:
        with socket.create_connection((host, port), timeout=0.2):
            return True
    except OSError:
        return False


def name_agent_request_trace(span: trace.Span, scope: dict[str, Any]) -> None:
    """Name mapped Agent API root spans for LangSmith while preserving route context."""
    method = scope.get("method")
    path = scope.get("path")
    if not isinstance(method, str) or not isinstance(path, str):
        return

    agent_name = AGENT_ROUTES.get((method.upper(), path))
    if agent_name is not None:
        span.set_attribute(
            "langsmith.trace.name", f"{agent_name} {method.upper()} {path}"
        )


def configure_langsmith_exporter(tracer_provider: TracerProvider) -> None:
    """Add the optional LangSmith destination without replacing local Jaeger."""
    endpoint = os.getenv("LANGSMITH_OTEL_TRACES_ENDPOINT", "").strip()
    api_key = os.getenv("LANGSMITH_API_KEY", "").strip()
    agent_id = os.getenv("LANGSMITH_AGENT_ID", "").strip()
    agent_environment = os.getenv("LANGSMITH_AGENT_ENVIRONMENT", "").strip()

    if not endpoint and not api_key:
        return
    if not endpoint or not api_key:
        logger.warning(
            "LangSmith trace export is disabled; configure both "
            "LANGSMITH_OTEL_TRACES_ENDPOINT and LANGSMITH_API_KEY."
        )
        return
    if bool(agent_id) != bool(agent_environment):
        logger.warning(
            "LangSmith trace export is disabled; configure both "
            "LANGSMITH_AGENT_ID and LANGSMITH_AGENT_ENVIRONMENT, or neither."
        )
        return

    headers = {"x-api-key": api_key}
    if agent_id and agent_environment:
        headers["Langsmith-Agent-Id"] = agent_id
        headers["Langsmith-Agent-Environment"] = agent_environment
    exporter = OTLPSpanExporter(endpoint=endpoint, headers=headers)
    tracer_provider.add_span_processor(BatchSpanProcessor(exporter))


def configure_observability(app: FastAPI) -> None:
    """Export local traces, with message content only when explicitly enabled."""
    if (
        os.getenv("OBSERVABILITY_ENABLED", "").lower() != "true"
        or os.getenv("OTEL_SDK_DISABLED", "").lower() == "true"
    ):
        return

    tracer_provider = TracerProvider(
        resource=Resource.create({"service.name": "agent-stack-sandbox-agent-api"})
    )
    if local_otlp_receiver_available():
        tracer_provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
    else:
        logger.warning(
            "Local OTLP receiver is unavailable; skipping Agent API span export. "
            "Start Jaeger and restart the Agent API to enable local traces."
        )
    configure_langsmith_exporter(tracer_provider)
    trace.set_tracer_provider(tracer_provider)
    Agent.instrument_all(
        InstrumentationSettings(
            tracer_provider=tracer_provider,
            include_content=os.getenv("OBSERVABILITY_CAPTURE_CONTENT", "").lower()
            == "true",
            include_binary_content=False,
            include_model_request_parameters=False,
        )
    )
    FastAPIInstrumentor.instrument_app(
        app,
        tracer_provider=tracer_provider,
        server_request_hook=name_agent_request_trace,
    )
