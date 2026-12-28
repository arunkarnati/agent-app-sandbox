"""MCP tools that call the local FastAPI agent API."""

import asyncio
import json
import os
import uuid
from typing import TypedDict
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from opentelemetry import trace
from opentelemetry.trace import Status, StatusCode
from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator

DEFAULT_AGENT_API_URL = "http://127.0.0.1:8003/"
AGENT_API_TIMEOUT_SECONDS = 180


class RunAgentOutput(TypedDict):
    """Readable response and A2UI summary returned by an agent run."""

    response: str
    a2ui_surfaces: list[str]


def _parse_event_stream(body: str) -> list[dict[str, object]]:
    """Parse JSON data frames from an AG-UI server-sent event stream."""
    events: list[dict[str, object]] = []
    for block in body.replace("\r\n", "\n").split("\n\n"):
        data = "\n".join(
            line[5:].lstrip() for line in block.splitlines() if line.startswith("data:")
        )
        if not data:
            continue

        try:
            event = json.loads(data)
        except json.JSONDecodeError:
            continue
        if isinstance(event, dict):
            events.append(event)

    return events


def _summarize_a2ui_surfaces(events: list[dict[str, object]]) -> list[str]:
    """Summarize emitted A2UI surfaces without returning renderer operations."""
    surfaces: dict[str, set[str]] = {}
    for event in events:
        if (
            event.get("type") != "ACTIVITY_SNAPSHOT"
            or event.get("activityType") != "a2ui-surface"
        ):
            continue

        content = event.get("content")
        if not isinstance(content, dict):
            continue

        operations = content.get("a2ui_operations")
        if not isinstance(operations, list):
            continue

        for operation in operations:
            if not isinstance(operation, dict):
                continue
            surface_id: object = None
            create_surface = operation.get("createSurface")
            if isinstance(create_surface, dict):
                surface_id = create_surface.get("surfaceId")
            if not isinstance(surface_id, str) or not surface_id:
                continue

            version = operation.get("version")
            if isinstance(version, str):
                surfaces.setdefault(surface_id, set()).add(version)
            else:
                surfaces.setdefault(surface_id, set())

    return [
        f"{surface_id} ({', '.join(sorted(versions))})" if versions else surface_id
        for surface_id, versions in sorted(surfaces.items())
    ]


def _extract_response(events: list[dict[str, object]]) -> str:
    """Join assistant text deltas and fall back to the terminal run result."""
    message_roles: dict[str, str] = {}
    message_text: dict[str, list[str]] = {}
    finished_result: object = None

    for event in events:
        event_type = event.get("type")
        if event_type == "RUN_ERROR":
            message = event.get("message")
            raise ToolError(
                message if isinstance(message, str) else "The agent API run failed."
            )

        if event_type == "TEXT_MESSAGE_START":
            message_id = event.get("messageId")
            role = event.get("role", "assistant")
            if isinstance(message_id, str) and isinstance(role, str):
                message_roles[message_id] = role
                message_text.setdefault(message_id, [])
        elif event_type == "TEXT_MESSAGE_CONTENT":
            message_id = event.get("messageId")
            delta = event.get("delta")
            if (
                isinstance(message_id, str)
                and isinstance(delta, str)
                and message_roles.get(message_id, "assistant") == "assistant"
            ):
                message_text.setdefault(message_id, []).append(delta)
        elif event_type == "RUN_FINISHED":
            finished_result = event.get("result")

    response = "".join(
        "".join(parts)
        for message_id, parts in message_text.items()
        if message_roles.get(message_id, "assistant") == "assistant"
    ).strip()
    if response:
        return response

    if isinstance(finished_result, str):
        return finished_result
    if finished_result is not None:
        return json.dumps(finished_result, ensure_ascii=False)
    return ""


def _call_agent_api(prompt: str) -> RunAgentOutput:
    """Send one AG-UI run to the FastAPI agent and summarize its response."""
    agent_api_url = os.environ.get("AGENT_API_URL", DEFAULT_AGENT_API_URL)
    run_id = str(uuid.uuid4())
    request_body = {
        "threadId": str(uuid.uuid4()),
        "runId": run_id,
        "protocolVersion": "1.0",
        "messages": [
            {
                "id": str(uuid.uuid4()),
                "role": "user",
                "content": prompt,
            }
        ],
    }
    request = Request(
        agent_api_url,
        data=json.dumps(request_body).encode("utf-8"),
        headers=_request_headers(),
        method="POST",
    )

    try:
        with urlopen(request, timeout=AGENT_API_TIMEOUT_SECONDS) as response:
            events = _parse_event_stream(response.read().decode("utf-8"))
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace").strip()[:500]
        error.close()
        suffix = f": {detail}" if detail else ""
        raise ToolError(f"Agent API returned HTTP {error.code}{suffix}") from error
    except (TimeoutError, URLError) as error:
        raise ToolError(
            "Could not reach the agent API at "
            f"{agent_api_url}. Start it and check AGENT_API_URL."
        ) from error
    except UnicodeDecodeError as error:
        raise ToolError("The agent API returned a non-UTF-8 response.") from error

    response_text = _extract_response(events)
    if not any(event.get("type") == "RUN_FINISHED" for event in events):
        raise ToolError("The agent API response ended before the run completed.")

    a2ui_surfaces = _summarize_a2ui_surfaces(events)
    if not response_text:
        response_text = (
            "The agent completed without a text response."
            if not a2ui_surfaces
            else "The agent completed and produced an A2UI surface."
        )

    return {"response": response_text, "a2ui_surfaces": a2ui_surfaces}


def _request_headers() -> dict[str, str]:
    """Add W3C trace context without adding prompt or result content."""
    headers = {
        "Accept": "text/event-stream",
        "Content-Type": "application/json",
    }
    TraceContextTextMapPropagator().inject(headers)
    return headers


async def _run_traced_agent_api_call(prompt: str) -> RunAgentOutput:
    """Trace one MCP tool call and its outbound AG-UI request."""
    with trace.get_tracer(__name__).start_as_current_span(
        "mcp.tool.run_agent",
        attributes={
            "mcp.tool.name": "run_agent",
            "sandbox.workflow": "mcp-run-agent",
        },
        record_exception=False,
        set_status_on_exception=False,
    ) as span:
        try:
            return await asyncio.to_thread(_call_agent_api, prompt)
        except Exception:
            # Mark failure without attaching exception text or tool content.
            span.set_status(Status(StatusCode.ERROR))
            raise


def register_agent_tools(server: MCPServer) -> None:
    """Register the agent API prompt capability on an MCP server."""

    @server.tool()
    async def run_agent(prompt: str) -> RunAgentOutput:
        """Send a prompt to the sandbox agent API and return its readable response.

        Use this when you want the Pydantic AI agent to handle a prompt. The
        response includes a summary of any A2UI surfaces; it does not render UI.
        """
        if not prompt.strip():
            raise ToolError("Prompt must not be empty.")

        return await _run_traced_agent_api_call(prompt)
