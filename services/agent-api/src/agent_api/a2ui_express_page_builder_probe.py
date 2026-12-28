"""Probe the production-shaped direct-update page-builder workflow."""

import asyncio
import json
from copy import deepcopy
from typing import Any
from uuid import uuid4

from pydantic import BaseModel, Field
from pydantic_ai import Agent, ModelRetry, RunContext
from pydantic_ai.messages import ModelMessage, ToolReturnPart

from agent_api.a2ui_activities import A2UISurfaceActivity
from agent_api.a2ui_compiler import (
    SANDBOX_A2UI_CATALOG_ID,
    express_prompt_for_surface,
)
from agent_api.a2ui_direct_update_compiler import (
    compile_direct_updates,
    renderer_state_from_operations,
    renderer_state_snapshot,
)
from agent_api.agent_catalog import AgentName

A2UI_EXPRESS_PAGE_BUILDER_PROBE_ID = "a2ui-express-page-builder"
A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID = "express-page-builder-surface"
SECTION_ACTIVITY_EMISSION_INTERVAL_SECONDS = 0.9
BUILD_PAGE_TOOL_NAME = "build_express_page"
EDIT_PAGE_TOOL_NAME = "render_express_page_update"

_EXPRESS_PROMPT = express_prompt_for_surface(
    A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
    ("updateComponents", "updateDataModel"),
)

PAGE_BUILDER_INSTRUCTIONS = (
    "You orchestrate the isolated A2UI Express page-builder probe. Use only "
    "synthetic data and the sandbox BasicCatalog. Never write A2UI Express or "
    "UI source directly in a chat response. For a new page, call "
    "build_express_page with ordered sections containing a short heading and "
    "complete source content. For an existing-page edit, call "
    "render_express_page_update with only the requested changes, based on "
    "prior successful tool results. Summarize the completed tool result accurately. "
    "If any section fails, name the failed sections and do not claim that the page "
    "was completed. A scaffold may have been emitted even when later updates fail. "
    "The probe uses BasicCatalog stand-ins and does not run production "
    "application code or use production catalog data."
)

SECTION_DESIGNER_INSTRUCTIONS = (
    f"{_EXPRESS_PROMPT}\n\n"
    "Write one direct A2UI Express update for the provided scaffold section. "
    "Use only Card, Column, and Text from the sandbox BasicCatalog. Begin the "
    'block with `surface("express-page-builder-surface", update=true)`. '
    "The scaffold has an existing Card wrapper whose ID is section_id and whose "
    "child is content_component_id. Update content_component_id, never the wrapper. "
    "Add component IDs beginning with component_id_prefix, and keep every child "
    "reference within that prefix. Bind data only below data_path_prefix. Inside "
    "formatString, use `${/section_id/field}` with the actual section ID, such as "
    "`${/section_2/heading}`. Never put the assignment `$` inside the braces as "
    "in `${$/section_2/heading}`. Do not "
    "recreate the root, wrapper, or sibling sections. For example, when section_id "
    "is section_1, update section_1_content and define children such as "
    "section_1_heading and section_1_body; do not update section_1 itself. Return "
    "exactly one <a2ui>...</a2ui> block with assignment syntax and no explanation."
)

PAGE_REVIEW_INSTRUCTIONS = (
    f"{_EXPRESS_PROMPT}\n\n"
    "Review the assembled synthetic page using its ordered source sections, "
    "section results, and current A2UI state. Return an empty corrections list "
    "when all assigned content is present and no loading nodes remain. For a "
    "needed correction, return only direct update Express for that section, "
    "with its section_id. Do not change other sections or invent content. "
    "Use only Card, Column, and Text from BasicCatalog."
)


class PageSectionRequest(BaseModel):
    """One ordered synthetic section requested for a new page."""

    heading: str = Field(description="Short visible heading for the section.")
    content: str = Field(
        description="Complete synthetic source content for this section."
    )


class SectionCorrection(BaseModel):
    """One optional final-review correction scoped to a section."""

    section_id: str = Field(description="Existing scaffold section ID to update.")
    express_source: str = Field(
        description="Direct update Express for that section only."
    )


class PageReviewResult(BaseModel):
    """Final page review and any section-local correction fragments."""

    summary: str = Field(description="Concise result of reviewing the assembled page.")
    corrections: list[SectionCorrection] = Field(
        description="Empty when no changes are needed; otherwise section updates."
    )


def _successful_tool_traces(messages: list[ModelMessage]) -> list[dict[str, Any]]:
    """Read this probe's accepted activities from prior tool results."""
    traces: list[dict[str, Any]] = []
    for message in messages:
        for part in message.parts:
            if not isinstance(part, ToolReturnPart):
                continue
            if part.tool_name not in {BUILD_PAGE_TOOL_NAME, EDIT_PAGE_TOOL_NAME}:
                continue
            content = part.content
            if isinstance(content, str):
                try:
                    content = json.loads(content)
                except json.JSONDecodeError:
                    continue
            if (
                isinstance(content, dict)
                and content.get("probe") == A2UI_EXPRESS_PAGE_BUILDER_PROBE_ID
                and content.get("valid") is True
                and isinstance(content.get("emitted_operations"), list)
            ):
                traces.append(content)
    return traces


def _history_operations(traces: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        operation
        for trace in traces
        for operation in trace["emitted_operations"]
        if isinstance(operation, dict)
    ]


def _validate_section_scope(operations: list[dict[str, Any]], section_id: str) -> None:
    """Reject direct updates that escape the assigned section subtree."""
    component_prefix = f"{section_id}_"
    data_prefix = f"/{section_id}"
    for operation in operations:
        component_update = operation.get("updateComponents")
        if isinstance(component_update, dict):
            for component in component_update.get("components", []):
                component_id = component.get("id")
                if not isinstance(component_id, str) or not component_id.startswith(
                    component_prefix
                ):
                    raise ModelRetry(
                        f"Section {section_id!r} may update only IDs beginning "
                        f"with {component_prefix!r}."
                    )
                _validate_component_references(component, component_prefix, data_prefix)

        data_update = operation.get("updateDataModel")
        if isinstance(data_update, dict):
            path = data_update.get("path", "")
            if not isinstance(path, str) or not (
                path == data_prefix or path.startswith(f"{data_prefix}/")
            ):
                raise ModelRetry(
                    f"Section {section_id!r} may update data only under "
                    f"{data_prefix!r}; received {path!r}."
                )


def _validate_component_references(
    value: Any, component_prefix: str, data_prefix: str
) -> None:
    if isinstance(value, list):
        for item in value:
            _validate_component_references(item, component_prefix, data_prefix)
        return
    if not isinstance(value, dict):
        return

    binding_path = value.get("@path")
    if isinstance(binding_path, str) and not (
        binding_path == data_prefix or binding_path.startswith(f"{data_prefix}/")
    ):
        raise ModelRetry(
            f"Section data binding {binding_path!r} escapes its assigned scope."
        )

    for key in ("child", "children"):
        references = value.get(key)
        if isinstance(references, str):
            references = [references]
        if isinstance(references, list):
            for reference in references:
                if isinstance(reference, str) and not reference.startswith(
                    component_prefix
                ):
                    raise ModelRetry(
                        f"Section component reference {reference!r} escapes its scope."
                    )

    for item in value.values():
        _validate_component_references(item, component_prefix, data_prefix)


def _surface_snapshot(
    operations: list[dict[str, Any]],
) -> dict[str, Any]:
    state = renderer_state_from_operations(
        operations, A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID
    )
    return renderer_state_snapshot(state, A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID)


async def _design_section_update(
    designer: Agent[None, str],
    section_id: str,
    section: PageSectionRequest,
    scaffold_operations: list[dict[str, Any]],
) -> tuple[str, list[dict[str, Any]], dict[str, Any]]:
    """Ask a designer for one validated, section-local update."""
    feedback = ""
    source = ""
    for _ in range(3):
        task = {
            "section_id": section_id,
            "content_component_id": f"{section_id}_content",
            "component_id_prefix": f"{section_id}_",
            "data_path_prefix": f"$/{section_id}/",
            "heading": section.heading,
            "complete_source_content": section.content,
            "a2ui_events": scaffold_operations,
            "previous_compiler_feedback": feedback,
        }
        result = await designer.run(json.dumps(task, ensure_ascii=False))
        try:
            source = _extract_express_block(result.output)
            _validate_express_bindings(source)
            compilation = compile_direct_updates(
                source,
                scaffold_operations,
                A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
            )
            _validate_section_scope(compilation.operations, section_id)
            return source, compilation.operations, compilation.validation
        except (ModelRetry, ValueError) as error:
            feedback = str(error)

    raise ValueError(
        f"Section {section_id} could not compile: {feedback}\nLast source:\n{source}"
    )


def _extract_express_block(source: str) -> str:
    start = source.find("<a2ui>")
    end = source.find("</a2ui>", start + 6)
    if start < 0 or end < 0 or source.find("<a2ui>", start + 1) >= 0:
        raise ValueError("Expected exactly one complete <a2ui>...</a2ui> block.")
    return source[start : end + len("</a2ui>")]


def _validate_express_bindings(source: str) -> None:
    """Reject assignment syntax accidentally copied into string bindings."""
    if "${$/" in source:
        raise ModelRetry(
            "Use `${/section_id/path}` inside formatString; the assignment `$` "
            "belongs only in expressions like `$/section_id/path = value`."
        )


def build_a2ui_express_page_builder_probe_agent(
    model: str,
) -> Agent[None, str]:
    """Build the isolated scaffold, section-fill, review, and edit probe."""
    agent: Agent[None, str] = Agent(
        model,
        name=AgentName.A2UI_PAGE_BUILDER.value,
        instructions=PAGE_BUILDER_INSTRUCTIONS,
    )
    section_designer: Agent[None, str] = Agent(
        model,
        name=AgentName.A2UI_SECTION_DESIGNER.value,
        instructions=SECTION_DESIGNER_INSTRUCTIONS,
    )
    reviewer: Agent[None, PageReviewResult] = Agent(
        model,
        name=AgentName.A2UI_PAGE_REVIEWER.value,
        output_type=PageReviewResult,
        instructions=PAGE_REVIEW_INSTRUCTIONS,
    )

    @agent.tool(sequential=True, retries=2)
    async def build_express_page(
        ctx: RunContext[None], sections: list[PageSectionRequest]
    ) -> str:
        """Publish a scaffold, fill its sections concurrently, then review it."""
        if not sections:
            raise ModelRetry("Provide at least one section for the new page.")

        section_ids = [f"section_{index + 1}" for index in range(len(sections))]
        scaffold_components: list[dict[str, Any]] = [
            {"id": "root", "component": "Column", "children": section_ids}
        ]
        for section_id, section in zip(section_ids, sections):
            scaffold_components.extend(
                [
                    {
                        "id": section_id,
                        "component": "Card",
                        "child": f"{section_id}_content",
                    },
                    {
                        "id": f"{section_id}_content",
                        "component": "Text",
                        "text": f"Loading {section.heading}…",
                    },
                ]
            )
        scaffold_operations = [
            {
                "version": "1.0",
                "updateComponents": {
                    "surfaceId": A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
                    "components": scaffold_components,
                },
            }
        ]
        renderer_state_from_operations(
            scaffold_operations, A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID
        )
        await ctx.emit(
            A2UISurfaceActivity(
                activity_id=str(uuid4()),
                operations=scaffold_operations,
            )
        )

        emitted_operations = deepcopy(scaffold_operations)
        section_emit_lock = asyncio.Lock()
        event_loop = asyncio.get_running_loop()
        last_emit_at = event_loop.time()

        async def fill_section(index: int) -> dict[str, Any]:
            nonlocal last_emit_at
            section_id = section_ids[index]
            section = sections[index]
            try:
                source, operations, validation = await _design_section_update(
                    section_designer,
                    section_id,
                    section,
                    scaffold_operations,
                )
                async with section_emit_lock:
                    # Keep section work concurrent while spacing visible events.
                    delay = SECTION_ACTIVITY_EMISSION_INTERVAL_SECONDS - (
                        event_loop.time() - last_emit_at
                    )
                    if delay > 0:
                        await asyncio.sleep(delay)
                    candidate = [*emitted_operations, *operations]
                    _surface_snapshot(candidate)
                    await ctx.emit(
                        A2UISurfaceActivity(
                            activity_id=str(uuid4()),
                            operations=operations,
                        )
                    )
                    emitted_operations.extend(deepcopy(operations))
                    last_emit_at = event_loop.time()
                return {
                    "section_id": section_id,
                    "heading": section.heading,
                    "express_source": source,
                    "emitted_operations": operations,
                    "validation": validation,
                    "status": "completed",
                }
            except Exception as error:
                return {
                    "section_id": section_id,
                    "heading": section.heading,
                    "status": "failed",
                    "error": str(error),
                }

        section_results = await asyncio.gather(
            *(fill_section(index) for index in range(len(sections)))
        )
        final_review: dict[str, Any] = {"status": "skipped"}
        all_sections_completed = all(
            section["status"] == "completed" for section in section_results
        )
        if all_sections_completed:
            review_feedback = ""
            for _ in range(3):
                review_input = {
                    "task": "final_page_review",
                    "sections": [
                        {"section_id": section_id, **section.model_dump()}
                        for section_id, section in zip(section_ids, sections)
                    ],
                    "section_results": section_results,
                    "current_a2ui_operations": emitted_operations,
                    "current_state": _surface_snapshot(emitted_operations),
                    "previous_validation_feedback": review_feedback,
                }
                try:
                    review = await reviewer.run(
                        json.dumps(review_input, ensure_ascii=False)
                    )
                    candidate_operations = deepcopy(emitted_operations)
                    correction_results: list[dict[str, Any]] = []
                    seen_section_ids: set[str] = set()
                    for correction in review.output.corrections:
                        if correction.section_id not in section_ids:
                            raise ModelRetry(
                                f"Unknown review section {correction.section_id!r}."
                            )
                        if correction.section_id in seen_section_ids:
                            raise ModelRetry(
                                f"Review returned duplicate section "
                                f"{correction.section_id!r}."
                            )
                        seen_section_ids.add(correction.section_id)
                        source = _extract_express_block(correction.express_source)
                        _validate_express_bindings(source)
                        compilation = compile_direct_updates(
                            source,
                            candidate_operations,
                            A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
                        )
                        _validate_section_scope(
                            compilation.operations, correction.section_id
                        )
                        candidate_operations.extend(compilation.operations)
                        correction_results.append(
                            {
                                "section_id": correction.section_id,
                                "express_source": source,
                                "emitted_operations": compilation.operations,
                                "validation": compilation.validation,
                                "status": "completed",
                            }
                        )

                    review_operations = candidate_operations[len(emitted_operations) :]
                    _surface_snapshot(candidate_operations)
                    if review_operations:
                        async with section_emit_lock:
                            await ctx.emit(
                                A2UISurfaceActivity(
                                    activity_id=str(uuid4()),
                                    operations=review_operations,
                                )
                            )
                            emitted_operations.extend(review_operations)
                    final_review = {
                        "status": "completed",
                        "summary": review.output.summary,
                        "corrections": correction_results,
                    }
                    break
                except Exception as error:
                    review_feedback = str(error)
            else:
                final_review = {
                    "status": "failed",
                    "error": review_feedback,
                    "attempts": 3,
                }

        state = _surface_snapshot(emitted_operations)
        trace = {
            "probe": A2UI_EXPRESS_PAGE_BUILDER_PROBE_ID,
            "synthetic": True,
            "mode": "page-build",
            "catalog_id": SANDBOX_A2UI_CATALOG_ID,
            "surface_id": A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
            "section_ids": section_ids,
            "scaffold_operations": scaffold_operations,
            "sections": section_results,
            "final_review": final_review,
            "emitted_operations": emitted_operations,
            "resulting_state": state,
            "valid": all_sections_completed,
            "validation": {
                "valid": all_sections_completed,
                "surface_ids": [A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID],
            },
        }
        return json.dumps(trace, ensure_ascii=False)

    @agent.tool(retries=3)
    async def render_express_page_update(
        ctx: RunContext[None], express_source: str
    ) -> str:
        """Compile and emit targeted updates against accepted SDK state."""
        prior_traces = _successful_tool_traces(ctx.messages)
        prior_operations = _history_operations(prior_traces)
        try:
            source = _extract_express_block(express_source)
            _validate_express_bindings(source)
            compilation = compile_direct_updates(
                source,
                prior_operations,
                A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
            )
        except (ValueError, ModelRetry) as error:
            raise ModelRetry(
                f"Direct update failed; revise the targeted Express source: {error}"
            ) from error

        if compilation.operations:
            await ctx.emit(
                A2UISurfaceActivity(
                    activity_id=str(uuid4()),
                    operations=compilation.operations,
                )
            )
        prior_state = renderer_state_snapshot(
            renderer_state_from_operations(
                prior_operations, A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID
            ),
            A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
        )
        resulting_state = renderer_state_snapshot(
            compilation.state, A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID
        )
        trace = {
            "probe": A2UI_EXPRESS_PAGE_BUILDER_PROBE_ID,
            "synthetic": True,
            "mode": "targeted-update",
            "catalog_id": SANDBOX_A2UI_CATALOG_ID,
            "surface_id": A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
            "prior_component_ids": [
                component["id"] for component in prior_state["components"]
            ],
            "prior_state": prior_state,
            "express_source": source,
            "compiled_operations": compilation.operations,
            "resulting_component_ids": [
                component["id"] for component in resulting_state["components"]
            ],
            "resulting_state": resulting_state,
            "emitted_operations": compilation.operations,
            "valid": True,
            "validation": compilation.validation,
        }
        return json.dumps(trace, ensure_ascii=False)

    return agent
