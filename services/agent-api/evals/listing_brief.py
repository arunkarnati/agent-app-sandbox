"""Run one opt-in evaluation of the synthetic listing-brief agent flow."""

import asyncio
import json
import os
import sys
from collections.abc import Iterable
from dataclasses import dataclass

from listing_data.artifacts import (
    SALE_LISTINGS_ARTIFACT_ID,
    load_sale_listing_artifact,
)
from pydantic_ai.messages import ModelMessage, ModelResponse, ToolCallPart

from agent_api.main import get_agent

RECORD_ID = "LISTING-1"
PROMPT = (
    "Use the listing-brief skill to write a concise, factual brief for "
    f"{RECORD_ID} from {SALE_LISTINGS_ARTIFACT_ID}. Use only artifact fields "
    "and identify the record as synthetic."
)


@dataclass(frozen=True)
class CriterionResult:
    name: str
    passed: bool
    evidence: str


def collect_tool_calls(messages: Iterable[ModelMessage]) -> list[ToolCallPart]:
    """Collect model-requested function calls from a completed agent run."""
    return [
        part
        for message in messages
        if isinstance(message, ModelResponse)
        for part in message.parts
        if isinstance(part, ToolCallPart)
    ]


def check_expected_tool_call(
    name: str,
    calls: list[ToolCallPart],
    expected_tool: str,
    expected_arguments: dict[str, str],
) -> CriterionResult:
    matching_call = next(
        (
            call
            for call in calls
            if call.tool_name == expected_tool
            and all(
                call.args_as_dict().get(key) == value
                for key, value in expected_arguments.items()
            )
        ),
        None,
    )
    observed = ", ".join(format_tool_call(call) for call in calls) or "none"
    evidence = (
        f"Observed {format_tool_call(matching_call)}."
        if matching_call is not None
        else f"Expected {expected_tool} with {expected_arguments}; observed: {observed}."
    )
    return CriterionResult(name, matching_call is not None, evidence)


def format_tool_call(call: ToolCallPart) -> str:
    arguments = json.dumps(call.args_as_dict(), sort_keys=True)
    return f"{call.tool_name}({arguments})"


async def run_listing_brief_evaluation() -> int:
    artifact = load_sale_listing_artifact(SALE_LISTINGS_ARTIFACT_ID, RECORD_ID)
    result = await get_agent().run(PROMPT)
    calls = collect_tool_calls(result.all_messages())
    criteria = [
        check_expected_tool_call(
            "Loads the requested skill",
            calls,
            "load_agent_skill",
            {"skill_name": "listing-brief"},
        ),
        check_expected_tool_call(
            "Retrieves the selected synthetic record",
            calls,
            "get_synthetic_sale_listing",
            {"artifact_id": SALE_LISTINGS_ARTIFACT_ID, "record_id": RECORD_ID},
        ),
    ]

    print("Agent evaluation: listing-brief")
    print("Live model run; educational example, not a product quality gate.\n")
    for criterion in criteria:
        status = "PASS" if criterion.passed else "FAIL"
        print(f"[{status}] {criterion.name}")
        print(f"  Evidence: {criterion.evidence}")

    passed_count = sum(criterion.passed for criterion in criteria)
    print(f"\nDeterministic score: {passed_count}/{len(criteria)} criteria passed")
    print("\nHuman review (not included in the score):")
    print("- Is the brief factually useful and concise?")
    print("- Are its claims supported by these synthetic listing fields?")
    print("- Does it identify the record as synthetic?")
    print("Reference listing: " + json.dumps(artifact.data, sort_keys=True))
    print("\nAgent response:")
    print(result.output)
    print(
        "\nInterpretation: this score checks two observable tool-use criteria. "
        "It does not prove overall answer quality, factuality, or production readiness."
    )
    return 0 if passed_count == len(criteria) else 1


def main() -> int:
    if not os.getenv("GOOGLE_API_KEY"):
        print(
            "Set GOOGLE_API_KEY in services/agent-api/.env before running this eval.",
            file=sys.stderr,
        )
        return 2

    return asyncio.run(run_listing_brief_evaluation())


if __name__ == "__main__":
    raise SystemExit(main())
