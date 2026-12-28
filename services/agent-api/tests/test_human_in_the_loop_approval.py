"""Regression tests for CopilotKit's AG-UI approval resume bridge."""

import asyncio
import json
import unittest
from collections.abc import AsyncIterator

from agent_api.human_approval_resume import (
    filter_duplicate_tool_result_events,
    normalize_human_approval_resume,
)


class HumanApprovalResumeTests(unittest.TestCase):
    def test_removes_matching_copilotkit_tool_message_when_resume_is_present(
        self,
    ) -> None:
        payload = _copilotkit_payload(approved=True)
        payload["resume"] = [
            {
                "interruptId": "int-another-call",
                "status": "resolved",
                "payload": {"approved": True},
            },
            {
                "interruptId": "int-demo-call",
                "status": "resolved",
                "payload": {"approved": True},
            },
        ]

        normalized = normalize_human_approval_resume(payload)

        self.assertIsNotNone(normalized)
        self.assertEqual(normalized["messages"], payload["messages"][:-1])
        self.assertEqual(normalized["resume"], payload["resume"])

    def test_converts_copilotkit_tool_message_to_resume_for_approve_and_reject(
        self,
    ) -> None:
        for approved in (True, False):
            with self.subTest(approved=approved):
                payload = _copilotkit_payload(approved=approved)

                normalized = normalize_human_approval_resume(payload)

                self.assertIsNotNone(normalized)
                self.assertEqual(normalized["messages"], payload["messages"][:-1])
                self.assertEqual(
                    normalized["resume"],
                    [
                        {
                            "interruptId": "int-demo-call",
                            "status": "resolved",
                            "payload": {"approved": approved},
                        }
                    ],
                )

    def test_leaves_unmatched_or_unrelated_tool_messages_unchanged(self) -> None:
        payload = _copilotkit_payload(approved=True)
        payload["resume"] = [
            {"interruptId": "int-other-call", "status": "resolved", "payload": {}}
        ]
        self.assertIsNone(normalize_human_approval_resume(payload))

        payload = _copilotkit_payload(approved=True, tool_name="other_tool")
        self.assertIsNone(normalize_human_approval_resume(payload))


class DuplicateToolResultFilterTests(unittest.TestCase):
    def test_filters_only_results_already_added_by_copilotkit(self) -> None:
        frames = [
            _sse_event(
                {
                    "type": "TOOL_CALL_RESULT",
                    "toolCallId": "approved-call",
                    "content": '{"approved":true}',
                }
            ),
            _sse_event(
                {
                    "type": "TOOL_CALL_RESULT",
                    "toolCallId": "other-call",
                    "content": "other result",
                }
            ),
            _sse_event({"type": "RUN_FINISHED", "outcome": {"type": "success"}}),
        ]

        async def body_iterator() -> AsyncIterator[bytes]:
            yield frames[0][:12]
            yield frames[0][12:] + frames[1] + frames[2]

        result = asyncio.run(
            _collect(
                filter_duplicate_tool_result_events(body_iterator(), {"approved-call"})
            )
        )

        self.assertEqual(result, frames[1] + frames[2])


async def _collect(body_iterator: AsyncIterator[bytes]) -> bytes:
    return b"".join([chunk async for chunk in body_iterator])


def _copilotkit_payload(
    *, approved: bool, tool_name: str = "propose_demo_status_change"
) -> dict[str, object]:
    return {
        "threadId": "human-approval-thread",
        "runId": "resume-run",
        "messages": [
            {
                "role": "assistant",
                "toolCalls": [
                    {
                        "id": "demo-call",
                        "type": "function",
                        "function": {
                            "name": tool_name,
                            "arguments": '{"status":"Ready"}',
                        },
                    }
                ],
            },
            {
                "role": "tool",
                "toolCallId": "demo-call",
                "content": json.dumps({"approved": approved}),
            },
        ],
    }


def _sse_event(event: dict[str, object]) -> bytes:
    return f"data: {json.dumps(event)}\n\n".encode()


if __name__ == "__main__":
    unittest.main()
