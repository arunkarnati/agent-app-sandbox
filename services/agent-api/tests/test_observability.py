"""Content capture requires explicit opt-in without enabling binary capture."""

import os
import unittest
from unittest.mock import Mock, patch

from fastapi import FastAPI

from agent_api.observability import configure_observability, name_agent_request_trace


class ObservabilityTests(unittest.TestCase):
    def test_agent_request_trace_name_includes_agent_and_route(self) -> None:
        span = Mock()

        name_agent_request_trace(
            span,
            {"method": "POST", "path": "/debug/workbench-run"},
        )

        span.set_attribute.assert_called_once_with(
            "langsmith.trace.name",
            "workbench_verification POST /debug/workbench-run",
        )

    def test_non_agent_route_keeps_default_trace_name(self) -> None:
        span = Mock()

        name_agent_request_trace(span, {"method": "GET", "path": "/healthz"})

        span.set_attribute.assert_not_called()

    def test_disabled_observability_ignores_langsmith_configuration(self) -> None:
        with (
            patch.dict(
                os.environ,
                {
                    "OBSERVABILITY_ENABLED": "false",
                    "LANGSMITH_OTEL_TRACES_ENDPOINT": "https://aws.api.smith.langchain.com/otel/v1/traces",
                    "LANGSMITH_API_KEY": "local-test-key",
                },
                clear=True,
            ),
            patch("agent_api.observability.TracerProvider") as provider_type,
            patch("agent_api.observability.Agent.instrument_all") as instrument,
            patch(
                "agent_api.observability.FastAPIInstrumentor.instrument_app"
            ) as fastapi,
        ):
            configure_observability(FastAPI())

            provider_type.assert_not_called()
            instrument.assert_not_called()
            fastapi.assert_not_called()

    def test_content_capture_requires_explicit_opt_in(self) -> None:
        for value in ("", "false", "1", "true"):
            with (
                self.subTest(value=value),
                patch.dict(
                    os.environ,
                    {
                        "OBSERVABILITY_ENABLED": "true",
                        "OBSERVABILITY_CAPTURE_CONTENT": value,
                    },
                    clear=True,
                ),
                patch("agent_api.observability.TracerProvider"),
                patch(
                    "agent_api.observability.local_otlp_receiver_available",
                    return_value=True,
                ),
                patch("agent_api.observability.BatchSpanProcessor"),
                patch("agent_api.observability.OTLPSpanExporter"),
                patch("agent_api.observability.trace.set_tracer_provider"),
                patch("agent_api.observability.FastAPIInstrumentor.instrument_app"),
                patch("agent_api.observability.Agent.instrument_all") as instrument,
            ):
                configure_observability(FastAPI())
                settings = instrument.call_args.args[0]
                self.assertEqual(settings.include_content, value == "true")
                self.assertFalse(settings.include_binary_content)
                self.assertFalse(settings.include_model_request_parameters)

    def test_langsmith_adds_optional_exporter_without_replacing_local_exporter(
        self,
    ) -> None:
        with (
            patch.dict(
                os.environ,
                {
                    "OBSERVABILITY_ENABLED": "true",
                    "LANGSMITH_OTEL_TRACES_ENDPOINT": "https://aws.api.smith.langchain.com/otel/v1/traces",
                    "LANGSMITH_API_KEY": "local-test-key",
                    "LANGSMITH_AGENT_ID": "sandbox",
                    "LANGSMITH_AGENT_ENVIRONMENT": "local",
                },
                clear=True,
            ),
            patch("agent_api.observability.TracerProvider") as provider_type,
            patch(
                "agent_api.observability.local_otlp_receiver_available",
                return_value=True,
            ),
            patch("agent_api.observability.BatchSpanProcessor") as processor_type,
            patch("agent_api.observability.OTLPSpanExporter") as exporter_type,
            patch("agent_api.observability.trace.set_tracer_provider"),
            patch("agent_api.observability.FastAPIInstrumentor.instrument_app"),
            patch("agent_api.observability.Agent.instrument_all"),
        ):
            provider = provider_type.return_value

            configure_observability(FastAPI())

            self.assertEqual(exporter_type.call_count, 2)
            exporter_type.assert_any_call()
            exporter_type.assert_any_call(
                endpoint="https://aws.api.smith.langchain.com/otel/v1/traces",
                headers={
                    "x-api-key": "local-test-key",
                    "Langsmith-Agent-Id": "sandbox",
                    "Langsmith-Agent-Environment": "local",
                },
            )
            self.assertEqual(provider.add_span_processor.call_count, 2)
            self.assertEqual(processor_type.call_count, 2)

    def test_langsmith_exporter_requires_endpoint_and_api_key(self) -> None:
        for configured in (
            {"LANGSMITH_API_KEY": "local-test-key"},
            {
                "LANGSMITH_OTEL_TRACES_ENDPOINT": "https://api.smith.langchain.com/otel/v1/traces"
            },
        ):
            with (
                self.subTest(configured=tuple(configured)),
                patch.dict(
                    os.environ,
                    {"OBSERVABILITY_ENABLED": "true", **configured},
                    clear=True,
                ),
                patch("agent_api.observability.TracerProvider"),
                patch(
                    "agent_api.observability.local_otlp_receiver_available",
                    return_value=True,
                ),
                patch("agent_api.observability.BatchSpanProcessor"),
                patch("agent_api.observability.OTLPSpanExporter") as exporter_type,
                patch("agent_api.observability.trace.set_tracer_provider"),
                patch("agent_api.observability.FastAPIInstrumentor.instrument_app"),
                patch("agent_api.observability.Agent.instrument_all"),
                self.assertLogs("agent_api.observability", level="WARNING"),
            ):
                configure_observability(FastAPI())
                exporter_type.assert_called_once_with()

    def test_langsmith_exporter_rejects_incomplete_agent_addressing(self) -> None:
        with (
            patch.dict(
                os.environ,
                {
                    "OBSERVABILITY_ENABLED": "true",
                    "LANGSMITH_OTEL_TRACES_ENDPOINT": "https://aws.api.smith.langchain.com/otel/v1/traces",
                    "LANGSMITH_API_KEY": "local-test-key",
                    "LANGSMITH_AGENT_ID": "sandbox",
                },
                clear=True,
            ),
            patch("agent_api.observability.TracerProvider") as provider_type,
            patch(
                "agent_api.observability.local_otlp_receiver_available",
                return_value=True,
            ),
            patch("agent_api.observability.BatchSpanProcessor"),
            patch("agent_api.observability.OTLPSpanExporter") as exporter_type,
            patch("agent_api.observability.trace.set_tracer_provider"),
            patch("agent_api.observability.FastAPIInstrumentor.instrument_app"),
            patch("agent_api.observability.Agent.instrument_all"),
            self.assertLogs("agent_api.observability", level="WARNING"),
        ):
            configure_observability(FastAPI())

            exporter_type.assert_called_once_with()
            provider_type.return_value.add_span_processor.assert_called_once()
