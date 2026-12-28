"""Check MCP trace propagation and content-free span attributes."""

import os
import unittest
from io import BytesIO
from unittest.mock import patch
from urllib.error import HTTPError

from mcp.server.mcpserver.exceptions import ToolError
from opentelemetry import baggage, context, trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import (
    InMemorySpanExporter,
)
from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator
from starlette.applications import Starlette
from starlette.testclient import TestClient

from agent_tools_mcp.observability import configure_observability
from agent_tools_mcp.server import create_app
from agent_tools_mcp.tools.agent import _run_traced_agent_api_call


class FakeAgentResponse:
    def __enter__(self) -> "FakeAgentResponse":
        return self

    def __exit__(self, *_args: object) -> None:
        return None

    def read(self) -> bytes:
        return b'data: {"type":"RUN_FINISHED","result":"private-response-sentinel"}\n\n'


class MCPObservabilityTests(unittest.IsolatedAsyncioTestCase):
    def test_http_server_requests_create_service_spans(self) -> None:
        exporter = InMemorySpanExporter()
        app = create_app()
        with (
            patch.dict(os.environ, {"OBSERVABILITY_ENABLED": "true"}),
            patch(
                "agent_tools_mcp.observability.OTLPSpanExporter",
                return_value=exporter,
            ),
            patch(
                "agent_tools_mcp.observability.local_otlp_receiver_available",
                return_value=True,
            ),
            patch("agent_tools_mcp.observability.trace.set_tracer_provider"),
        ):
            tracer_provider = configure_observability(app)

        self.assertIsNotNone(tracer_provider)
        with TestClient(app) as client:
            response = client.get("/healthz")

        self.assertEqual(response.status_code, 200)
        tracer_provider.force_flush()
        spans = exporter.get_finished_spans()
        server_span = next(span for span in spans if span.name == "GET /healthz")
        self.assertEqual(
            server_span.resource.attributes["service.name"],
            "agent-stack-sandbox-agent-tools-mcp",
        )
        tracer_provider.shutdown()

    async def test_run_agent_propagates_context_without_recording_content(self) -> None:
        exporter = InMemorySpanExporter()
        tracer_provider = TracerProvider()
        tracer_provider.add_span_processor(SimpleSpanProcessor(exporter))
        tracer = tracer_provider.get_tracer("test")
        captured_headers: dict[str, str] = {}

        def fake_urlopen(request, timeout):
            self.assertGreater(timeout, 0)
            captured_headers.update(
                {key.lower(): value for key, value in request.header_items()}
            )
            return FakeAgentResponse()

        with (
            patch(
                "agent_tools_mcp.tools.agent.trace.get_tracer",
                return_value=tracer,
            ),
            patch("agent_tools_mcp.tools.agent.urlopen", side_effect=fake_urlopen),
        ):
            token = context.attach(
                baggage.set_baggage("private-key", "private-baggage-sentinel")
            )
            try:
                result = await _run_traced_agent_api_call("private-prompt-sentinel")
            finally:
                context.detach(token)

        self.assertEqual(result["response"], "private-response-sentinel")
        self.assertIn("traceparent", captured_headers)

        spans = exporter.get_finished_spans()
        self.assertEqual(len(spans), 1)
        run_agent_span = spans[0]
        self.assertEqual(run_agent_span.name, "mcp.tool.run_agent")
        self.assertEqual(run_agent_span.attributes["mcp.tool.name"], "run_agent")
        self.assertEqual(run_agent_span.attributes["sandbox.workflow"], "mcp-run-agent")
        self.assertNotIn("private-prompt-sentinel", str(run_agent_span.attributes))
        self.assertNotIn("private-response-sentinel", str(run_agent_span.attributes))

        self.assertNotIn("baggage", captured_headers)
        propagated_context = TraceContextTextMapPropagator().extract(captured_headers)
        propagated_span = trace.get_current_span(propagated_context).get_span_context()
        self.assertEqual(propagated_span.trace_id, run_agent_span.context.trace_id)
        self.assertEqual(propagated_span.span_id, run_agent_span.context.span_id)
        agent_api_span = tracer.start_span(
            "agent-api.request", context=propagated_context
        )
        self.assertEqual(
            agent_api_span.context.trace_id, run_agent_span.context.trace_id
        )
        self.assertEqual(agent_api_span.parent.span_id, run_agent_span.context.span_id)
        agent_api_span.end()
        tracer_provider.shutdown()

    async def test_run_agent_error_does_not_record_exception_content(self) -> None:
        exporter = InMemorySpanExporter()
        tracer_provider = TracerProvider()
        tracer_provider.add_span_processor(SimpleSpanProcessor(exporter))
        tracer = tracer_provider.get_tracer("test")

        def failing_urlopen(_request, timeout):
            raise HTTPError(
                "http://agent-api",
                500,
                "failed",
                {},
                BytesIO(b"private-error-sentinel"),
            )

        with (
            patch(
                "agent_tools_mcp.tools.agent.trace.get_tracer",
                return_value=tracer,
            ),
            patch(
                "agent_tools_mcp.tools.agent.urlopen",
                side_effect=failing_urlopen,
            ),
        ):
            with self.assertRaises(ToolError):
                await _run_traced_agent_api_call("private-prompt-sentinel")

        span = exporter.get_finished_spans()[0]
        self.assertEqual(span.status.status_code.name, "ERROR")
        self.assertEqual(span.events, ())
        self.assertNotIn("private-error-sentinel", str(span.attributes))
        self.assertNotIn("private-prompt-sentinel", str(span.attributes))
        tracer_provider.shutdown()

    async def test_observability_disabled_does_not_configure_exporter(self) -> None:
        app = Starlette()
        with (
            patch.dict(os.environ, {"OBSERVABILITY_ENABLED": "false"}),
            patch("agent_tools_mcp.observability.OTLPSpanExporter") as exporter_factory,
        ):
            tracer_provider = configure_observability(app)

        self.assertIsNone(tracer_provider)
        exporter_factory.assert_not_called()
        self.assertEqual(app.user_middleware, [])


if __name__ == "__main__":
    unittest.main()
