import json
from collections.abc import AsyncIterator
from typing import Any


async def filter_duplicate_tool_result_events(
    body_iterator: AsyncIterator[bytes | str], tool_call_ids: set[str]
) -> AsyncIterator[bytes]:
    """Filter resumed approval results CopilotKit already added to the thread."""

    def is_duplicate_result(frame: bytes) -> bool:
        for line in frame.split(b"\n"):
            if line.startswith(b"data:"):
                try:
                    event = json.loads(line[5:].strip())
                except json.JSONDecodeError:
                    continue

                if (
                    isinstance(event, dict)
                    and event.get("type") == "TOOL_CALL_RESULT"
                    and isinstance(event.get("toolCallId"), str)
                    and event["toolCallId"] in tool_call_ids
                ):
                    return True
        return False

    buffer = b""
    async for chunk in body_iterator:
        chunk_bytes = chunk.encode() if isinstance(chunk, str) else chunk
        buffer = (buffer + chunk_bytes).replace(b"\r\n", b"\n")
        while b"\n\n" in buffer:
            frame, buffer = buffer.split(b"\n\n", 1)
            if not is_duplicate_result(frame):
                yield frame + b"\n\n"

    if buffer and not is_duplicate_result(buffer):
        yield buffer


def normalize_human_approval_resume(payload: object) -> dict[str, Any] | None:
    """Translate CopilotKit's approved tool message into AG-UI resume input.

    CopilotKit 1.89 resolves the interrupt by appending a tool message. Pydantic
    AI's AG-UI adapter expects the same decision in `RunAgentInput.resume`.
    """
    if not isinstance(payload, dict):
        return None

    messages = payload.get("messages")
    if (
        not isinstance(messages, list)
        or not messages
        or not isinstance(messages[-1], dict)
        or messages[-1].get("role") != "tool"
    ):
        return None

    existing_resume = payload.get("resume")
    if isinstance(existing_resume, list) and existing_resume:
        tool_call_id = messages[-1].get("toolCallId")
        if any(
            isinstance(entry, dict)
            and isinstance(entry.get("interruptId"), str)
            and entry["interruptId"] == f"int-{tool_call_id}"
            for entry in existing_resume
        ):
            return {**payload, "messages": messages[:-1]}
        return None

    approved_tool_calls = {
        call.get("id")
        for message in messages
        if isinstance(message, dict)
        and message.get("role") == "assistant"
        and isinstance(message.get("toolCalls"), list)
        for call in message["toolCalls"]
        if isinstance(call, dict)
        and call.get("type") == "function"
        and isinstance(call.get("function"), dict)
        and call["function"].get("name") == "propose_demo_status_change"
        and isinstance(call.get("id"), str)
    }

    message = messages[-1]
    if message.get("toolCallId") not in approved_tool_calls or not isinstance(
        message.get("content"), str
    ):
        return None

    try:
        decision = json.loads(message["content"])
    except json.JSONDecodeError:
        return None
    if not isinstance(decision, dict) or not isinstance(decision.get("approved"), bool):
        return None

    normalized = {**payload, "messages": messages[:-1]}
    normalized["resume"] = [
        {
            "interruptId": f"int-{message['toolCallId']}",
            "status": "resolved",
            "payload": decision,
        }
    ]
    return normalized
