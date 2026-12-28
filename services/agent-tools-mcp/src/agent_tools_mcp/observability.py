"""Optional metadata-only OpenTelemetry setup for the MCP service."""

import logging
import os
import socket
from urllib.parse import urlsplit

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.starlette import StarletteInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from starlette.applications import Starlette

MCP_SERVICE_NAME = "agent-stack-sandbox-agent-tools-mcp"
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


def configure_observability(app: Starlette) -> TracerProvider | None:
    """Instrument MCP HTTP requests and export spans only when enabled."""
    if (
        os.getenv("OBSERVABILITY_ENABLED", "").lower() != "true"
        or os.getenv("OTEL_SDK_DISABLED", "").lower() == "true"
    ):
        return None

    tracer_provider = TracerProvider(
        resource=Resource.create({"service.name": MCP_SERVICE_NAME})
    )
    if local_otlp_receiver_available():
        tracer_provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
    else:
        logger.warning(
            "Local OTLP receiver is unavailable; skipping MCP span export. "
            "Start Jaeger and restart Agent Tools MCP to enable local traces."
        )
    trace.set_tracer_provider(tracer_provider)
    StarletteInstrumentor().instrument_app(app, tracer_provider=tracer_provider)
    return tracer_provider


def shutdown_observability(tracer_provider: TracerProvider | None) -> None:
    """Flush pending spans before the local MCP process exits."""
    if tracer_provider is not None:
        tracer_provider.shutdown()
