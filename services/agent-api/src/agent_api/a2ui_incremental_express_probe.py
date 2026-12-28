"""Experimental SDK-native probe for model-authored A2UI surface updates.

Remove after the targeted-Express comparison is complete or its findings move
to a maintained product path.
"""

import json
from typing import Any
from uuid import uuid4

from pydantic_ai import Agent, RunContext
from pydantic_ai.messages import ModelMessage, ToolReturnPart
from pydantic_ai.settings import ModelSettings, ToolChoice

from agent_api.a2ui_activities import A2UISurfaceActivity
from agent_api.a2ui_compiler import (
    SANDBOX_A2UI_CATALOG_ID,
    express_prompt_for_surface,
)
from agent_api.a2ui_direct_update_compiler import compile_direct_updates
from agent_api.agent_catalog import AgentName

A2UI_INCREMENTAL_EXPRESS_PROBE_ID = "a2ui-express-incremental"
A2UI_INCREMENTAL_EXPRESS_SURFACE_ID = "incremental-express-surface"
A2UI_INCREMENTAL_EXPRESS_TOOL_NAME = "render_incremental_express_surface"

_EXPRESS_PROMPT = express_prompt_for_surface(
    A2UI_INCREMENTAL_EXPRESS_SURFACE_ID,
    ("updateComponents", "updateDataModel"),
)
A2UI_INCREMENTAL_EXPRESS_INSTRUCTIONS = (
    f"{_EXPRESS_PROMPT}\n\n"
    "You are the isolated A2UI Express follow-up edit probe. Use synthetic "
    "content and the supplied BasicCatalog only. For every request, call "
    "`render_incremental_express_surface`; never return Express as plain text. "
    "The frontend already owns the configured surface. On the first call, "
    "define its initial root and content as updates. On every call, begin the "
    'block with `surface("incremental-express-surface", update=true)`. '
    "Follow-up blocks describe only changed components and data paths, not a "
    "complete target page. Reuse component IDs from earlier successful tool "
    "results. For additions or removals, update the parent's child references "
    "and define only new or changed components; removing a child reference "
    "removes it from the rendered tree. Prior successful tool results in this "
    "conversation are the surface history. Keep your final response aligned "
    "with the emitted operations. This experiment is sandbox-only and does not "
    "exercise the production application or its product catalog."
)


def _successful_probe_tool_results(
    messages: list[ModelMessage],
) -> list[dict[str, Any]]:
    """Extract this probe's successful tool traces from model conversation history."""
    traces: list[dict[str, Any]] = []
    for message in messages:
        for part in message.parts:
            if not isinstance(part, ToolReturnPart):
                continue
            if part.tool_name != A2UI_INCREMENTAL_EXPRESS_TOOL_NAME:
                continue
            if isinstance(part.content, dict):
                trace = part.content
            elif isinstance(part.content, str):
                try:
                    trace = json.loads(part.content)
                except json.JSONDecodeError:
                    continue
            else:
                continue
            if (
                isinstance(trace, dict)
                and trace.get("probe") == A2UI_INCREMENTAL_EXPRESS_PROBE_ID
                and trace.get("valid") is True
                and isinstance(trace.get("emitted_operations"), list)
            ):
                traces.append(trace)
    return traces


def _history_operations(traces: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Collect accepted operations for SDK validation; do not rebuild a target."""
    return [
        operation
        for trace in traces
        for operation in trace["emitted_operations"]
        if isinstance(operation, dict)
    ]


def prepare_incremental_express_trace(
    express_source: str,
    history_messages: list[ModelMessage],
) -> dict[str, Any]:
    """Compile the model's initial surface or direct update and validate history."""
    prior_traces = _successful_probe_tool_results(history_messages)
    prior_operations = _history_operations(prior_traces)
    mode = "initial" if not prior_traces else "update"

    compilation = compile_direct_updates(
        express_source,
        prior_operations,
        A2UI_INCREMENTAL_EXPRESS_SURFACE_ID,
    )
    emitted_operations = compilation.operations
    validation = compilation.validation

    return {
        "probe": A2UI_INCREMENTAL_EXPRESS_PROBE_ID,
        "synthetic": True,
        "catalog_id": SANDBOX_A2UI_CATALOG_ID,
        "surface_id": A2UI_INCREMENTAL_EXPRESS_SURFACE_ID,
        "mode": mode,
        "prior_activity_count": len(prior_traces),
        "prior_operation_count": len(prior_operations),
        "express_source": express_source,
        "emitted_operations": emitted_operations,
        "valid": True,
        "validation": validation,
    }


def build_a2ui_incremental_express_probe_agent(
    model: str,
) -> Agent[None, str]:
    """Build the dedicated agent for the experimental SDK-native probe."""
    successful_run_id: str | None = None

    def model_settings(ctx: RunContext[None]) -> ModelSettings:
        # Force compilation until one tool call succeeds; then allow a final reply.
        tool_choice: ToolChoice = (
            "auto"
            if successful_run_id is not None and ctx.run_id == successful_run_id
            else [A2UI_INCREMENTAL_EXPRESS_TOOL_NAME]
        )
        return {"tool_choice": tool_choice}

    agent: Agent[None, str] = Agent(
        model,
        name=AgentName.A2UI_INCREMENTAL_EXPRESS_PROBE.value,
        instructions=A2UI_INCREMENTAL_EXPRESS_INSTRUCTIONS,
        model_settings=model_settings,
    )

    @agent.tool(retries=3)
    async def render_incremental_express_surface(
        ctx: RunContext[None], express_source: str
    ) -> str:
        """Compile model-authored Express directly into the A2UI operation to emit."""
        nonlocal successful_run_id
        trace = prepare_incremental_express_trace(express_source, ctx.messages)
        await ctx.emit(
            A2UISurfaceActivity(
                activity_id=str(uuid4()),
                operations=trace["emitted_operations"],
            )
        )
        successful_run_id = ctx.run_id
        return json.dumps(trace, ensure_ascii=False)

    return agent
