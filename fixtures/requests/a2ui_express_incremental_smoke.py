#!/usr/bin/env python3
"""Verify two incremental Express turns through CopilotKit Runtime HTTP.

From the repository root, prepare and start each service in its own terminal.
Run the environment-copy commands only when those local files are missing:

    test -f services/agent-api/.env || cp services/agent-api/.env.example services/agent-api/.env
    test -f apps/web/.env.local || cp apps/web/.env.example apps/web/.env.local

Set ``GOOGLE_API_KEY`` in ``services/agent-api/.env``. Terminal 1:

    cd services/agent-api && uv sync --locked && ./run-service.sh

Terminal 2:

    cd apps/web && pnpm install --frozen-lockfile && pnpm dev --hostname 127.0.0.1

Terminal 3, from the repository root:

    python fixtures/requests/a2ui_express_incremental_smoke.py

Pass ``--runtime-url`` to target another CopilotKit Runtime endpoint. Each
invocation creates a fresh thread and makes two model-backed requests. The
runner rebuilds AG-UI tool/activity history from the first SSE response before
sending the follow-up; this is required for the backend to see the prior page.
It checks the complete snapshots, incremental patch, streamed activities, and
accumulated renderer-state validation. The check uses synthetic prompts but
requires the configured model service and may incur model usage. It bypasses
the browser page, renderer, saved-run store, and production application/catalog code.

Explicit form for the default runtime URL (copy/paste as-is):

    python fixtures/requests/a2ui_express_incremental_smoke.py --runtime-url http://127.0.0.1:3000/api/copilotkit/agent/a2ui_express_incremental_probe_agent/run
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from typing import Any
from uuid import uuid4

DEFAULT_RUNTIME_URL = (
    "http://127.0.0.1:3000/api/copilotkit/"
    "agent/a2ui_express_incremental_probe_agent/run"
)
PROMPTS = (
    "Use A2UI Express to create one card containing the text Hello. "
    "Keep the assistant response aligned with the rendered page.",
    "Add another card right below it that says Hello world. Keep the first card.",
)


def _post_turn(
    runtime_url: str,
    thread_id: str,
    messages: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Post one AG-UI run and return its messages and decoded SSE events."""
    request_body = json.dumps(
        {
            "threadId": thread_id,
            "runId": str(uuid4()),
            "messages": messages,
            "tools": [],
            "context": [],
            "state": {},
        }
    ).encode("utf-8")
    request = urllib.request.Request(
        runtime_url,
        data=request_body,
        headers={
            "Accept": "text/event-stream",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            response_text = response.read().decode("utf-8")
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {error.code}: {detail}") from error
    except urllib.error.URLError as error:
        raise RuntimeError(f"Could not reach {runtime_url}: {error.reason}") from error

    events: list[dict[str, Any]] = []
    for line in response_text.splitlines():
        if not line.startswith("data: "):
            continue
        payload = line[6:]
        if payload == "[DONE]":
            continue
        try:
            event = json.loads(payload)
        except json.JSONDecodeError:
            continue
        if isinstance(event, dict):
            events.append(event)

    if not events:
        raise RuntimeError(f"No AG-UI events received. Response:\n{response_text}")

    run_errors = [event for event in events if event.get("type") == "RUN_ERROR"]
    if run_errors:
        raise RuntimeError(json.dumps(run_errors, indent=2))

    return _messages_from_events(events), events


def _messages_from_events(events: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Rebuild the AG-UI conversation history needed by the next turn."""
    messages: list[dict[str, Any]] = []
    tool_calls: dict[str, dict[str, Any]] = {}
    text_messages: dict[str, dict[str, Any]] = {}

    for event in events:
        event_type = event.get("type")

        if event_type == "TOOL_CALL_START":
            tool_call_id = event.get("toolCallId")
            if not isinstance(tool_call_id, str):
                continue
            call = {
                "id": tool_call_id,
                "type": "function",
                "function": {"name": event.get("toolCallName", ""), "arguments": ""},
            }
            message = {
                "id": event.get("parentMessageId", str(uuid4())),
                "role": "assistant",
                "toolCalls": [call],
            }
            tool_calls[tool_call_id] = call
            messages.append(message)

        elif event_type == "TOOL_CALL_ARGS":
            call = tool_calls.get(event.get("toolCallId"))
            if call is not None:
                call["function"]["arguments"] += event.get("delta", "")

        elif event_type == "ACTIVITY_SNAPSHOT":
            messages.append(
                {
                    "id": event.get("messageId", str(uuid4())),
                    "role": "activity",
                    "activityType": event.get("activityType", "activity"),
                    "content": event.get("content", {}),
                }
            )

        elif event_type == "TOOL_CALL_RESULT":
            messages.append(
                {
                    "id": event.get("messageId", str(uuid4())),
                    "role": "tool",
                    "toolCallId": event.get("toolCallId", ""),
                    "content": event.get("content", ""),
                }
            )

        elif event_type == "TEXT_MESSAGE_START":
            message_id = event.get("messageId")
            if isinstance(message_id, str):
                message = {"id": message_id, "role": "assistant", "content": ""}
                text_messages[message_id] = message

        elif event_type == "TEXT_MESSAGE_CONTENT":
            message = text_messages.get(event.get("messageId"))
            if message is not None:
                message["content"] += event.get("delta", "")

        elif event_type == "TEXT_MESSAGE_END":
            message = text_messages.pop(event.get("messageId"), None)
            if message is not None and message["content"]:
                messages.append(message)

    return messages


def _tool_trace(messages: list[dict[str, Any]]) -> dict[str, Any]:
    for message in messages:
        if message.get("role") != "tool":
            continue
        content = message.get("content")
        if isinstance(content, str):
            try:
                content = json.loads(content)
            except json.JSONDecodeError:
                continue
        if isinstance(content, dict) and content.get("probe") == "a2ui-express-incremental":
            return content
    raise RuntimeError("The run did not return the incremental Express tool result.")


def _root_children(trace: dict[str, Any]) -> list[str]:
    for operation in trace.get("compiled_snapshot", []):
        create_surface = operation.get("createSurface", {})
        for component in create_surface.get("components", []):
            if component.get("id") == "root":
                children = component.get("children", [])
                return children if isinstance(children, list) else []
    return []


def _check_data_value(trace: dict[str, Any], key: str, expected: str) -> None:
    for operation in trace.get("compiled_snapshot", []):
        data_model = operation.get("createSurface", {}).get("dataModel", {})
        if data_model.get(key) == expected:
            return
    raise RuntimeError(f"Compiled target does not contain {key}={expected!r}.")


def _check_trace(
    trace: dict[str, Any],
    *,
    expected_mode: str,
    required_ids: set[str],
    expected_root_children: set[str],
) -> None:
    if trace.get("mode") != expected_mode:
        raise RuntimeError(f"Expected mode {expected_mode!r}; got {trace.get('mode')!r}.")
    if trace.get("valid") is not True:
        raise RuntimeError("The backend tool result is not valid.")
    target_ids = set(trace.get("target_component_ids", []))
    if target_ids != required_ids:
        raise RuntimeError(
            f"Expected target IDs {sorted(required_ids)}; got {sorted(target_ids)}."
        )
    actual_root_children = set(_root_children(trace))
    if actual_root_children != expected_root_children:
        raise RuntimeError(
            "Compiled target root has unexpected children: "
            f"{sorted(actual_root_children)}."
        )
    validation = trace.get("validation", {})
    if validation.get("valid") is not True:
        raise RuntimeError("Accumulated renderer-state validation did not pass.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime-url", default=DEFAULT_RUNTIME_URL)
    args = parser.parse_args()

    thread_id = f"http-incremental-express-{uuid4()}"
    history: list[dict[str, Any]] = []
    results: list[dict[str, Any]] = []

    try:
        for turn_number, prompt in enumerate(PROMPTS, start=1):
            user_message = {"id": str(uuid4()), "role": "user", "content": prompt}
            turn_messages, events = _post_turn(
                args.runtime_url,
                thread_id,
                [*history, user_message],
            )
            history.extend([user_message, *turn_messages])
            trace = _tool_trace(turn_messages)
            if turn_number == 1:
                _check_trace(
                    trace,
                    expected_mode="initial",
                    required_ids={"root", "card_hello", "text_hello"},
                    expected_root_children={"card_hello"},
                )
                _check_data_value(trace, "hello", "Hello")
            else:
                _check_trace(
                    trace,
                    expected_mode="follow-up",
                    required_ids={
                        "root",
                        "card_hello",
                        "text_hello",
                        "card_hello_world",
                        "text_hello_world",
                    },
                    expected_root_children={"card_hello", "card_hello_world"},
                )
                prior_ids = set(trace.get("prior_component_ids", []))
                if not {"root", "card_hello", "text_hello"}.issubset(prior_ids):
                    raise RuntimeError("Follow-up did not receive the first turn's component state.")
                patch_components = {
                    component.get("id")
                    for operation in trace.get("emitted_operations", [])
                    for component in operation.get("updateComponents", {}).get("components", [])
                }
                expected_patch_components = {
                    "root",
                    "card_hello_world",
                    "text_hello_world",
                }
                if patch_components != expected_patch_components:
                    raise RuntimeError(
                        "Follow-up component patch differs from the expected root + new subtree: "
                        f"{sorted(patch_components)}."
                    )
                if not any(
                    operation.get("updateDataModel", {}).get("path") == "/hello_world"
                    and operation.get("updateDataModel", {}).get("value") == "Hello world"
                    for operation in trace.get("emitted_operations", [])
                ):
                    raise RuntimeError("Follow-up patch does not include /hello_world data.")
                _check_data_value(trace, "hello_world", "Hello world")

            if not any(event.get("type") == "RUN_FINISHED" for event in events):
                raise RuntimeError(f"Turn {turn_number} did not finish successfully.")
            finished = next(
                event for event in events if event.get("type") == "RUN_FINISHED"
            )
            if finished.get("outcome", {}).get("type") != "success":
                raise RuntimeError(f"Turn {turn_number} did not finish successfully.")
            activity = next(
                (event for event in events if event.get("type") == "ACTIVITY_SNAPSHOT"),
                None,
            )
            if activity is None:
                raise RuntimeError(f"Turn {turn_number} emitted no A2UI activity.")
            activity_operations = activity.get("content", {}).get("a2ui_operations")
            if activity_operations != trace.get("emitted_operations"):
                raise RuntimeError(f"Turn {turn_number} activity differs from the tool patch.")

            results.append(
                {
                    "turn": turn_number,
                    "mode": trace["mode"],
                    "valid": trace["valid"],
                    "prior_component_ids": trace.get("prior_component_ids", []),
                    "compiled_snapshot": trace.get("compiled_snapshot", []),
                    "target_component_ids": trace.get("target_component_ids", []),
                    "emitted_operations": trace.get("emitted_operations", []),
                }
            )

    except (RuntimeError, KeyError) as error:
        print(f"FAIL: {error}", file=sys.stderr)
        return 1

    print(json.dumps({"thread_id": thread_id, "results": results}, indent=2))
    print("PASS: the second HTTP run retained the first card and added Hello world.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
