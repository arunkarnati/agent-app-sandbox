import inspect
import json
import logging
import os
from functools import lru_cache
from typing import Annotated, Any, Literal
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from listing_data.artifacts import (
    SALE_LISTINGS_ARTIFACT_ID,
    list_sale_listing_summaries,
    load_sale_listing_artifact,
)
from pydantic import BaseModel, Field, ValidationError
from pydantic_ai import Agent, DeferredToolRequests, RunContext
from pydantic_ai.toolsets import FunctionToolset
from pydantic_ai.ui.ag_ui import AGUIAdapter
from starlette.responses import Response

from agent_api.a2ui_activities import (
    A2UISurfaceActivity,
    split_progressive_updates,
)
from agent_api.a2ui_agent import (
    A2UI_CATALOG_PROBE_INSTRUCTIONS,
    A2UI_PROBE_CATALOG_ID,
    A2UI_PROBE_CATALOG_SCHEMA,
    A2UIAgentDependencies,
    compile_and_validate_express_source,
    decompile_a2ui_snapshot,
)
from agent_api.a2ui_compiler import (
    SANDBOX_A2UI_SURFACE_ID,
    compile_express_source,
)
from agent_api.a2ui_debug_tools import router as a2ui_debug_tools_router
from agent_api.a2ui_express_page_builder_probe import (
    build_a2ui_express_page_builder_probe_agent,
)
from agent_api.a2ui_incremental_express_probe import (
    build_a2ui_incremental_express_probe_agent,
)
from agent_api.a2ui_macro_probe import (
    build_a2ui_macro_probe_agent,
    get_a2ui_macro_definition,
)
from agent_api.a2ui_template_service import TemplateRender
from agent_api.a2ui_update_adapter_probe import (
    A2UI_UPDATE_ADAPTER_PROBE_CATALOG_SCHEMA,
    A2UIUpdateAdapterProbeDependencies,
    build_a2ui_update_adapter_probe_agent,
)
from agent_api.agent_catalog import AgentName
from agent_api.agent_skills import get_skill, list_skills
from agent_api.configuration import router as configuration_router
from agent_api.document_extraction_probe import (
    router as document_extraction_probe_router,
)
from agent_api.human_approval_resume import (
    filter_duplicate_tool_result_events,
    normalize_human_approval_resume,
)
from agent_api.human_in_the_loop_demo import create_human_in_the_loop_demo_agent
from agent_api.listing_research_subagent import (
    LISTING_RESEARCH_AGENT_DESCRIPTION,
    LISTING_RESEARCH_AGENT_SOURCE,
    ListingResearchDependencies,
    create_listing_research_agent,
)
from agent_api.observability import configure_observability
from agent_api.sale_listing_templates import SaleListingTemplateAdapter
from agent_api.saved_template_api import create_saved_template_router
from agent_api.saved_template_repository import SQLiteSavedTemplateRepository
from agent_api.saved_templates import SavedTemplateService
from agent_api.subagent_trace import SubagentTrace, TraceStatus

logger = logging.getLogger(__name__)

# Keep the compiler's surface ID aligned with the frontend's managed demo surface.
SURFACE_ID = SANDBOX_A2UI_SURFACE_ID
AGENT_SOURCE = "services/agent-api/src/agent_api/main.py:get_agent"
SKILL_SOURCE = "services/agent-api/src/agent_api/skills"
sale_listing_template_adapter = SaleListingTemplateAdapter()


AGENT_MODEL = "google:gemini-3.5-flash-lite"


class AgentToolInvocationRequest(BaseModel):
    agent_id: str
    tool_name: str
    arguments: dict[str, Any]


@lru_cache(maxsize=1)
def get_a2ui_update_adapter_probe_agent() -> Agent[
    A2UIUpdateAdapterProbeDependencies, str
]:
    model = AGENT_MODEL if os.getenv("GOOGLE_API_KEY") else "test"
    return build_a2ui_update_adapter_probe_agent(model)


@lru_cache(maxsize=1)
def get_a2ui_incremental_express_probe_agent() -> Agent[None, str]:
    model = AGENT_MODEL if os.getenv("GOOGLE_API_KEY") else "test"
    return build_a2ui_incremental_express_probe_agent(model)


@lru_cache(maxsize=1)
def get_a2ui_express_page_builder_probe_agent() -> Agent[None, str]:
    model = AGENT_MODEL if os.getenv("GOOGLE_API_KEY") else "test"
    return build_a2ui_express_page_builder_probe_agent(model)


@lru_cache(maxsize=1)
def get_a2ui_macro_probe_agent() -> Agent[None, str]:
    model = AGENT_MODEL if os.getenv("GOOGLE_API_KEY") else "test"
    return build_a2ui_macro_probe_agent(model)


WORKBENCH_SMOKE_PROMPT = (
    "Use get_demo_catalog to list the available sample items. Keep the response "
    "concise and state that the data is synthetic."
)
WORKBENCH_SMOKE_INSTRUCTIONS = (
    "You are a read-only workbench verification agent. Use only the provided "
    "get_demo_catalog tool, which returns deterministic synthetic items. "
    "Do not call any other tools or take any other actions."
)
MCP_APPS_DEMO_INSTRUCTIONS = (
    "You are a focused MCP Apps demonstration agent. When asked to show the "
    "synthetic status, call the available show_synthetic_status tool with "
    "sample_id SAMPLE-1 and status ready. Explain that CopilotKit renders "
    "the tool's linked UI resource in the chat. Do not invent data or use "
    "other tools."
)
TEMPLATE_DESIGNER_INSTRUCTIONS = (
    "Create one reusable A2UI Express card structure for the provided "
    "template description and required data paths. Use only Card, Column, and "
    "Text from the v1.0 basic catalog, and bind every required path. Express "
    "components as assignments, with child component IDs as arguments and "
    "data bindings written as $/field_name. For example: <a2ui>\n"
    "root = Card(content)\ncontent = Column([title, detail])\n"
    "title = Text($/title)\ndetail = Text($/detail)\n</a2ui>. "
    "Return structure and bindings only, with no data assignments or record "
    "values. Return one complete <a2ui> block without Markdown or explanation."
)


def get_demo_catalog() -> list[dict[str, str]]:
    """Return a small, deterministic catalog of synthetic demo items."""
    return [
        {"name": "Cedar", "category": "sample", "status": "ready"},
        {"name": "Juniper", "category": "sample", "status": "draft"},
        {"name": "Willow", "category": "sample", "status": "ready"},
    ]


@lru_cache(maxsize=1)
def get_workbench_verification_agent() -> Agent[None, str]:
    model = AGENT_MODEL if os.getenv("GOOGLE_API_KEY") else "test"
    agent: Agent[None, str] = Agent(
        model,
        name=AgentName.WORKBENCH_VERIFICATION.value,
        instructions=WORKBENCH_SMOKE_INSTRUCTIONS,
    )
    agent.tool_plain(get_demo_catalog)
    return agent


@lru_cache(maxsize=1)
def get_mcp_apps_demo_agent() -> Agent[None, str]:
    """Build an agent whose only available tools come from MCP Apps middleware."""

    model = AGENT_MODEL if os.getenv("GOOGLE_API_KEY") else "test"
    return Agent(
        model,
        name=AgentName.MCP_APPS_DEMO.value,
        instructions=MCP_APPS_DEMO_INSTRUCTIONS,
    )


AGENT_INSTRUCTIONS = (
    "You are a helpful assistant in a generic software playground. "
    "When the user explicitly asks to use the listing research subagent or "
    "demonstrate a subagent flow, call delegate_listing_research with the "
    "requested record from the allowlisted synthetic artifact, and use only "
    "its returned result. This flow takes precedence over the listing-brief "
    "skill flow. If the user also asks for a card, call render_summary_surface "
    "with the subagent's title and factual summary. "
    "Skills are reusable instruction files loaded on demand. When the user asks "
    "for a concise factual sale-listing brief or explicitly requests the "
    "listing-brief skill, call load_agent_skill with listing-brief before "
    "working, then follow its instructions. Use the allowlisted synthetic "
    "listing tool for listing data and do not invent listing values. When the "
    "user asks for a card or visual brief, follow the skill's instruction to "
    "call render_summary_surface after the listing lookup. "
    "Use get_demo_catalog when the user asks to see the available sample "
    "items. Make clear that the returned data is synthetic. When the user "
    "asks to update the status card in the browser, use the set_demo_status "
    "frontend tool with a short message. When the user asks for a visual "
    "summary, call render_summary_surface with a title, a one-sentence "
    "summary, and a short synthetic status; this tool emits A2UI v1.0 BasicCatalog "
    "operations. When the user explicitly asks "
    "to use A2UI Express or the v1.0 path, call render_express_surface "
    "instead. Its express_source argument must be a complete "
    "<a2ui>...</a2ui> block with component assignments and bound data; "
    "do not pass plain prose or show the DSL as chat text.\n\n"
    "The Express tool accepts Card(child), Column(children), and Text(text, "
    "variant?) from a v1.0 catalog; Text variants are body or caption. Use "
    "component variables for child references and $/key for data bindings. "
    "Example: <a2ui>\nroot = Card(content)\ncontent = Column([title, summary])"
    '\ntitle = Text($/title)\nsummary = Text($/summary)\n$/title = "Summary"'
    '\n$/summary = "Synthetic details"\n</a2ui>'
    "\n\nWhen the user asks to convert a provided A2UI v1.0 BasicCatalog snapshot "
    "to reusable Express, call decompile_a2ui_snapshot with its operations. "
    "This converts surface structure only; hydration data is omitted. Do not "
    "use it for snapshots that require a custom catalog."
    "\n\nThe shared listing-data package provides a synthetic sale-listing artifact "
    f"{SALE_LISTINGS_ARTIFACT_ID}, with record IDs LISTING-1 and LISTING-2. "
    "When the user asks for a model-generated sale-listing template, call "
    "render_cached_template with a stable template_key, concise "
    "template_description, artifact_id, and record_id. Reuse the key and "
    "description with other records. The backend loads and validates record "
    "values; do not send listing fields as tool arguments or invent their "
    "values. "
    "The backend designer receives only the description and required paths; "
    "do not write Express source yourself. "
    "Only use lowercase field identifiers made of letters, numbers, and "
    "underscores. When the user asks for the backend-authored "
    "sale-listing template, call render_authored_template with artifact_id and "
    "record_id. Both tools load the listing from the shared artifact and hydrate "
    "the same fields. State that the sample listing is synthetic. Do not call "
    "both template tools unless the user asks to compare them."
)


@lru_cache(maxsize=1)
def get_agent() -> Agent[A2UIAgentDependencies, str]:
    # Keep discovery endpoints usable without credentials while run_agent enforces readiness.
    model = AGENT_MODEL if os.getenv("GOOGLE_API_KEY") else "test"
    agent: Agent[A2UIAgentDependencies, str] = Agent(
        model,
        name=AgentName.SANDBOX_ASSISTANT.value,
        instructions=AGENT_INSTRUCTIONS,
    )
    listing_research_agent = create_listing_research_agent(model)
    template_designer: Agent[None, str] = Agent(
        model,
        name=AgentName.A2UI_TEMPLATE_DESIGNER.value,
        instructions=TEMPLATE_DESIGNER_INSTRUCTIONS,
    )

    async def generate_template_source(
        template_description: str,
        required_data_paths: tuple[str, ...],
        validation_feedback: str | None,
    ) -> str:
        prompt = (
            f"Template description: {template_description}\n"
            "Required data paths:\n"
            + "\n".join(f"- {path}" for path in required_data_paths)
        )
        if validation_feedback is not None:
            prompt += (
                "\nThe previous source failed validation: "
                f"{validation_feedback}\nReturn a corrected complete template."
            )
        result = await template_designer.run(prompt)
        return result.output

    async def emit_template_result(
        ctx: RunContext[A2UIAgentDependencies], result: TemplateRender
    ) -> str:
        # Coalesce repeated template tool calls in one agent run into one surface.
        activity_id = f"{ctx.run_id}:template-surface" if ctx.run_id else str(uuid4())
        if result.scaffold_operations:
            await ctx.emit(
                A2UISurfaceActivity(
                    activity_id=activity_id,
                    operations=result.scaffold_operations,
                )
            )
        await ctx.emit(
            A2UISurfaceActivity(
                activity_id=activity_id,
                operations=[
                    *result.scaffold_operations,
                    *result.hydration_operations,
                ],
            )
        )

        tool_result: dict[str, object] = {"template_cache": result.cache_report}
        if result.express_source:
            tool_result["express_source"] = result.express_source
        return json.dumps(tool_result)

    agent.tool_plain(get_demo_catalog)

    @agent.tool_plain
    def load_agent_skill(skill_name: Literal["listing-brief"]) -> str:
        """Load the instructions for an allowlisted agent skill on demand."""
        return get_skill(skill_name).instructions

    @agent.tool_plain
    def get_synthetic_sale_listing(
        artifact_id: Annotated[str, Field(examples=[SALE_LISTINGS_ARTIFACT_ID])],
        record_id: Annotated[str, Field(examples=["LISTING-1"])],
    ) -> dict[str, object]:
        """Load one validated record from the allowlisted synthetic listing artifact.

        Args:
            artifact_id: The synthetic sale-listing artifact identifier.
            record_id: The record identifier contained in that artifact.
        """
        artifact = load_sale_listing_artifact(artifact_id, record_id)
        return {
            "artifact_id": artifact.artifact_id,
            "record_id": artifact.record_id,
            "synthetic": artifact.synthetic,
            "listing": artifact.data,
        }

    @agent.tool
    async def delegate_listing_research(
        ctx: RunContext[A2UIAgentDependencies],
        artifact_id: Literal["sample-sale-listings-v1"],
        record_id: str,
    ) -> str:
        """Delegate factual research of one synthetic sale listing to a child agent.

        Args:
            artifact_id: The allowlisted synthetic sale-listing artifact ID.
            record_id: The record ID requested by the user.
        """
        trace = SubagentTrace(ctx)
        await trace.update_step(
            step_id="parent-delegation",
            agent="demo_agent",
            action="delegate_listing_research",
            depth=0,
            status="running",
            detail="Parent agent is delegating listing research.",
        )
        await trace.update_step(
            step_id="child-agent",
            agent="listing_research_agent",
            action="Research the requested listing",
            depth=1,
            status="running",
            detail="Child agent started with its own run and message history.",
        )

        async def update_listing_lookup(status: TraceStatus, detail: str) -> None:
            await trace.update_step(
                step_id="child-listing-lookup",
                agent="listing_research_agent",
                action="get_synthetic_sale_listing",
                depth=2,
                status=status,
                detail=detail,
            )

        try:
            result = await listing_research_agent.run(
                f"Research record {record_id} from artifact {artifact_id}. "
                "Return a concise factual listing summary.",
                deps=ListingResearchDependencies(
                    update_listing_lookup=update_listing_lookup,
                    artifact_id=artifact_id,
                    record_id=record_id,
                ),
                usage=ctx.usage,
            )
        except Exception:
            await trace.update_step(
                step_id="child-agent",
                agent="listing_research_agent",
                action="Research the requested listing",
                depth=1,
                status="failed",
                detail="Child agent did not complete the listing research.",
            )
            await trace.update_step(
                step_id="parent-delegation",
                agent="demo_agent",
                action="delegate_listing_research",
                depth=0,
                status="failed",
                detail="Parent did not receive a completed child result.",
            )
            raise

        child_output = result.output.model_dump()
        await trace.set_result(
            {
                "record_id": child_output["record_id"],
                "title": child_output["title"],
                "factual_summary": child_output["factual_summary"],
                "synthetic": child_output["synthetic"],
            }
        )
        await trace.update_step(
            step_id="child-agent",
            agent="listing_research_agent",
            action="Research the requested listing",
            depth=1,
            status="completed",
            detail="Child agent returned a factual summary from the listing artifact.",
        )
        await trace.update_step(
            step_id="parent-delegation",
            agent="demo_agent",
            action="delegate_listing_research",
            depth=0,
            status="completed",
            detail="Parent received the child agent's structured result.",
        )
        return json.dumps(
            {
                "subagent": "listing_research_agent",
                "result": child_output,
            }
        )

    @agent.tool_plain
    def render_summary_surface(title: str, summary: str, status: str) -> str:
        """Render a small A2UI v1.0 summary card using synthetic text."""
        source = (
            "<a2ui>\n"
            "root = Card(content)\n"
            "content = Column([title, summary, status])\n"
            "title = Text($/title)\n"
            "summary = Text($/summary)\n"
            'status = Text($/status, variant="caption")\n'
            f"$/title = {json.dumps(title, ensure_ascii=False)}\n"
            f"$/summary = {json.dumps(summary, ensure_ascii=False)}\n"
            f"$/status = {json.dumps(status, ensure_ascii=False)}\n"
            "</a2ui>"
        )
        operations = compile_express_source(source, surface_id=SURFACE_ID)
        return json.dumps({"a2ui_operations": operations})

    @agent.tool
    async def render_express_surface(
        ctx: RunContext[A2UIAgentDependencies], express_source: str
    ) -> str:
        """Compile a complete A2UI Express block and stream its generated surface.

        Args:
            express_source: A complete <a2ui>...</a2ui> block with components and data bindings.
        """
        catalog_schema = ctx.deps.catalog_schema
        operations, validation = compile_and_validate_express_source(
            express_source,
            SURFACE_ID,
            catalog_schema,
        )

        updates = split_progressive_updates(operations)
        # Reuse the activity ID so AG-UI replaces this snapshot with the next stage.
        activity_id = str(uuid4())
        # Emit inside the tool to send each stage before the run ends.
        if updates.scaffold:
            await ctx.emit(
                A2UISurfaceActivity(
                    activity_id=activity_id,
                    operations=updates.scaffold,
                )
            )
        if updates.hydration:
            await ctx.emit(
                A2UISurfaceActivity(
                    activity_id=activity_id,
                    operations=[*updates.scaffold, *updates.hydration],
                )
            )

        # The activity is the sole surface transport; returning operations here
        # would make the adapter create a second activity for the same surface.
        return json.dumps(
            {
                "express_source": express_source,
                "catalog_id": (
                    A2UI_PROBE_CATALOG_ID if catalog_schema is not None else None
                ),
                "validation": validation,
            }
        )

    agent.tool_plain(decompile_a2ui_snapshot)

    @agent.tool
    async def render_cached_template(
        ctx: RunContext[A2UIAgentDependencies],
        template_key: str,
        template_description: str,
        artifact_id: str,
        record_id: str,
    ) -> str:
        """Generate or reuse an Express template for a backend listing record.

        Args:
            template_key: Stable lowercase name used to reuse the template.
            template_description: Short layout intent, without record values.
            artifact_id: Allowlisted backend sale-listing artifact identifier.
            record_id: Record identifier contained in the selected artifact.
        """
        artifact = load_sale_listing_artifact(artifact_id, record_id)
        result = await sale_listing_template_adapter.prepare_generated(
            template_key=template_key,
            template_description=template_description,
            surface_id=SURFACE_ID,
            data=artifact.data,
            generate_source=generate_template_source,
            artifact_source=artifact.source_metadata(),
        )
        return await emit_template_result(ctx, result)

    @agent.tool
    async def render_authored_template(
        ctx: RunContext[A2UIAgentDependencies], artifact_id: str, record_id: str
    ) -> str:
        """Reuse the authored sale-listing card with a backend artifact record.

        Args:
            artifact_id: Allowlisted backend sale-listing artifact identifier.
            record_id: Record identifier contained in the selected artifact.
        """
        artifact = load_sale_listing_artifact(artifact_id, record_id)
        result = await sale_listing_template_adapter.prepare_authored(
            surface_id=SURFACE_ID,
            data=artifact.data,
            artifact_source=artifact.source_metadata(),
        )
        return await emit_template_result(ctx, result)

    return agent


@lru_cache(maxsize=1)
def get_human_in_the_loop_demo_agent() -> Agent[None, str | DeferredToolRequests]:
    model = AGENT_MODEL if os.getenv("GOOGLE_API_KEY") else "test"
    return create_human_in_the_loop_demo_agent(model)


app = FastAPI(title="Agent Stack Sandbox API")
configure_observability(app)
app.include_router(a2ui_debug_tools_router)
app.include_router(configuration_router)
app.include_router(document_extraction_probe_router)
app.include_router(
    create_saved_template_router(
        SavedTemplateService(SQLiteSavedTemplateRepository()), seed_examples=True
    )
)


@app.get("/healthz")
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/readyz")
async def readyz() -> dict[str, str]:
    readiness_detail = get_agent_readiness_detail()
    if readiness_detail is not None:
        raise HTTPException(
            status_code=503,
            detail=readiness_detail,
        )

    return {
        "status": "ready",
        "detail": "GOOGLE_API_KEY is configured; Gemini connectivity is not checked.",
    }


def get_agent_readiness_detail() -> str | None:
    if not os.getenv("GOOGLE_API_KEY"):
        return "GOOGLE_API_KEY is not configured; agent requests cannot run."

    return None


@app.get("/debug/system-prompt")
async def debug_system_prompt() -> dict[str, str]:
    return {"system_prompt": AGENT_INSTRUCTIONS}


@app.get("/debug/skills")
async def debug_skills() -> dict[str, list[dict[str, str]]]:
    return {"skills": list_skills()}


def get_agent_tool_workbench_agents():
    return {
        AgentName.SANDBOX_ASSISTANT.value: ("Sandbox assistant", get_agent()),
        AgentName.A2UI_UPDATE_ADAPTER_PROBE.value: (
            "A2UI Express update adapter",
            get_a2ui_update_adapter_probe_agent(),
        ),
        AgentName.A2UI_INCREMENTAL_EXPRESS_PROBE.value: (
            "A2UI Express targeted updates",
            get_a2ui_incremental_express_probe_agent(),
        ),
        AgentName.A2UI_PAGE_BUILDER.value: (
            "A2UI Express page builder",
            get_a2ui_express_page_builder_probe_agent(),
        ),
        AgentName.A2UI_MACRO_PROBE.value: (
            "A2UI macro expansion",
            get_a2ui_macro_probe_agent(),
        ),
        AgentName.HUMAN_APPROVAL_DEMO.value: (
            "Human approval demo",
            get_human_in_the_loop_demo_agent(),
        ),
        AgentName.WORKBENCH_VERIFICATION.value: (
            "Synthetic workbench verification",
            get_workbench_verification_agent(),
        ),
    }


@app.get("/debug/agent-tools")
async def debug_agent_tool_catalog() -> dict[str, object]:
    agents = []
    for agent_id, (label, agent) in get_agent_tool_workbench_agents().items():
        tools = [
            {
                "name": tool.name,
                "description": tool.description or "",
                "parameters_schema": tool.function_schema.json_schema,
                "directly_invocable": not tool.takes_ctx,
                "invocation_note": (
                    ""
                    if not tool.takes_ctx
                    else "This tool requires an active agent run context. Use the probe chat to run it."
                ),
            }
            for toolset in agent.toolsets
            if isinstance(toolset, FunctionToolset)
            for tool in toolset.tools.values()
        ]
        agents.append(
            {
                "id": agent_id,
                "label": label,
                "tools": tools,
                "catalog_note": "",
            }
        )
    agents.append(
        {
            "id": AgentName.MCP_APPS_DEMO.value,
            "label": "MCP Apps demo",
            "tools": [],
            "catalog_note": (
                "MCP Apps tools are supplied by the connected frontend at runtime. "
                "Open the MCP Apps probe to inspect and run them."
            ),
        }
    )
    return {"agents": agents}


@app.post("/debug/agent-tools/invoke")
async def invoke_agent_tool(request: AgentToolInvocationRequest) -> dict[str, object]:
    agent_info = get_agent_tool_workbench_agents().get(request.agent_id)
    if agent_info is None:
        raise HTTPException(status_code=404, detail="Unknown agent selection.")

    _, agent = agent_info
    selected_tool = next(
        (
            tool
            for toolset in agent.toolsets
            if isinstance(toolset, FunctionToolset)
            for tool in toolset.tools.values()
            if tool.name == request.tool_name
        ),
        None,
    )
    if selected_tool is None:
        raise HTTPException(
            status_code=404, detail="Tool is not registered for this agent."
        )
    if selected_tool.takes_ctx:
        raise HTTPException(
            status_code=409,
            detail=(
                "This tool requires an active agent run context. Use the associated "
                "probe chat to invoke it."
            ),
        )

    try:
        arguments = selected_tool.function_schema.validator.validate_python(
            request.arguments
        )
    except ValidationError as error:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Tool arguments do not match the displayed schema.",
                "issues": error.errors(include_url=False),
            },
        ) from error

    try:
        result = selected_tool.function(**arguments)
        if inspect.isawaitable(result):
            result = await result
    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=f"Tool invocation failed: {error}",
        ) from error
    except Exception as error:
        logger.exception("Agent tool invocation failed for %s", request.tool_name)
        raise HTTPException(
            status_code=500,
            detail="Tool invocation failed unexpectedly. Check the Agent API logs.",
        ) from error

    return {"result": jsonable_encoder(result)}


@app.get("/debug/tools")
async def debug_tools() -> dict[str, list[dict[str, str]]]:
    tools = [
        {"name": tool.name, "description": tool.description or ""}
        for toolset in get_agent().toolsets
        if isinstance(toolset, FunctionToolset)
        for tool in toolset.tools.values()
    ]
    return {"tools": tools}


@app.get("/debug/capabilities")
async def debug_capabilities() -> dict[str, object]:
    agent = get_agent()
    tools = [
        {"name": tool.name, "description": tool.description or ""}
        for toolset in agent.toolsets
        if isinstance(toolset, FunctionToolset)
        for tool in toolset.tools.values()
    ]
    registered_tool_names = {tool["name"] for tool in tools}
    readiness_detail = get_agent_readiness_detail()
    runtime_available = readiness_detail is None
    runtime_detail = readiness_detail or (
        "GOOGLE_API_KEY is configured; Gemini connectivity is not checked."
    )
    capabilities: list[dict[str, object]] = [
        {
            "kind": "tool",
            **tool,
            "source": AGENT_SOURCE,
            "registered": True,
            "available": runtime_available,
            "availability_detail": runtime_detail,
        }
        for tool in tools
    ]
    capabilities.extend(
        {
            "kind": "skill",
            **skill,
            "source": f"{SKILL_SOURCE}/{skill['name']}/SKILL.md",
            "registered": True,
            "available": runtime_available,
            "availability_detail": runtime_detail,
        }
        for skill in list_skills()
    )
    subagent_registered = "delegate_listing_research" in registered_tool_names
    capabilities.append(
        {
            "kind": "subagent",
            "name": AgentName.LISTING_RESEARCH.value,
            "description": LISTING_RESEARCH_AGENT_DESCRIPTION,
            "source": LISTING_RESEARCH_AGENT_SOURCE,
            "registered": subagent_registered,
            "available": runtime_available and subagent_registered,
            "availability_detail": (
                runtime_detail
                if subagent_registered
                else "The parent agent has no registered delegation tool."
            ),
        }
    )
    return {
        "runtime": {
            "status": "ready" if runtime_available else "not_ready",
            "detail": runtime_detail,
        },
        "capabilities": capabilities,
    }


@app.get("/debug/template-cache")
async def debug_template_cache() -> dict[str, list[dict[str, object]]]:
    return {"templates": sale_listing_template_adapter.inventory()}


@app.get("/debug/authored-template-sources")
async def debug_authored_template_sources() -> dict[str, list[dict[str, str]]]:
    return {"templates": sale_listing_template_adapter.authored_source_inventory()}


@app.get("/artifacts/{artifact_id}/records")
async def get_artifact_records(artifact_id: str) -> dict[str, object]:
    try:
        records = list_sale_listing_summaries(artifact_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error

    return {
        "artifact_id": artifact_id,
        "records": [
            {"record_id": record.record_id, "title": record.title} for record in records
        ],
    }


@app.post("/")
async def run_agent(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the agent."
            ),
        )

    # The adapter turns the incoming request into a run and forwards its events as AG-UI.
    return await AGUIAdapter.dispatch_request(
        request,
        agent=get_agent(),
        deps=A2UIAgentDependencies(),
    )


@app.post("/debug/a2ui-catalog-demo")
async def run_a2ui_catalog_demo_agent(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the A2UI catalog demo agent."
            ),
        )

    return await AGUIAdapter.dispatch_request(
        request,
        agent=get_agent(),
        deps=A2UIAgentDependencies(catalog_schema=A2UI_PROBE_CATALOG_SCHEMA),
        instructions=A2UI_CATALOG_PROBE_INSTRUCTIONS,
    )


@app.post("/debug/mcp-apps-demo")
async def run_mcp_apps_demo_agent(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the MCP Apps probe."
            ),
        )

    return await AGUIAdapter.dispatch_request(
        request,
        agent=get_mcp_apps_demo_agent(),
        instructions=MCP_APPS_DEMO_INSTRUCTIONS,
    )


@app.post("/debug/a2ui-express-update-adapter-demo")
async def run_a2ui_express_update_adapter_demo(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the A2UI Express-to-update adapter probe."
            ),
        )

    return await AGUIAdapter.dispatch_request(
        request,
        agent=get_a2ui_update_adapter_probe_agent(),
        deps=A2UIUpdateAdapterProbeDependencies(
            catalog_schema=A2UI_UPDATE_ADAPTER_PROBE_CATALOG_SCHEMA
        ),
    )


@app.post("/debug/a2ui-express-incremental-demo")
async def run_a2ui_express_incremental_demo(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the incremental A2UI Express probe."
            ),
        )

    return await AGUIAdapter.dispatch_request(
        request,
        agent=get_a2ui_incremental_express_probe_agent(),
    )


@app.post("/debug/a2ui-express-page-builder-demo")
async def run_a2ui_express_page_builder_demo(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the A2UI Express page-builder probe."
            ),
        )

    return await AGUIAdapter.dispatch_request(
        request,
        agent=get_a2ui_express_page_builder_probe_agent(),
    )


@app.post("/debug/a2ui-macros-demo")
async def run_a2ui_macro_probe(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the A2UI macro probe."
            ),
        )

    return await AGUIAdapter.dispatch_request(
        request,
        agent=get_a2ui_macro_probe_agent(),
    )


@app.get("/debug/a2ui-macros-definition")
async def read_a2ui_macro_definition() -> dict[str, object]:
    return {"macro_definition": get_a2ui_macro_definition()}


@app.post("/debug/human-in-the-loop")
async def run_human_in_the_loop_demo(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the human approval demo."
            ),
        )

    try:
        payload = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise HTTPException(
            status_code=400,
            detail="The human approval demo requires a valid AG-UI request.",
        ) from error

    normalized_payload = normalize_human_approval_resume(payload)
    if normalized_payload is not None:
        body = json.dumps(normalized_payload).encode()

        async def receive() -> dict[str, object]:
            return {"type": "http.request", "body": body, "more_body": False}

        request = Request(request.scope, receive)

    response = await AGUIAdapter.dispatch_request(
        request, agent=get_human_in_the_loop_demo_agent()
    )
    resume = normalized_payload.get("resume") if normalized_payload else None
    duplicate_tool_call_ids = (
        {
            entry["interruptId"].removeprefix("int-")
            for entry in resume
            if isinstance(entry, dict)
            and isinstance(entry.get("interruptId"), str)
            and entry["interruptId"].startswith("int-")
        }
        if isinstance(resume, list)
        else set()
    )
    if duplicate_tool_call_ids and hasattr(response, "body_iterator"):
        response.body_iterator = filter_duplicate_tool_result_events(
            response.body_iterator, duplicate_tool_call_ids
        )
    return response


@app.post("/debug/workbench-run")
async def run_workbench_verification(request: Request) -> Response:
    if get_agent_readiness_detail() is not None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Set GOOGLE_API_KEY in services/agent-api/.env and restart the "
                "backend to run the synthetic workbench check."
            ),
        )

    try:
        payload = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise HTTPException(
            status_code=400,
            detail="The synthetic workbench run requires a valid AG-UI request.",
        ) from error

    expected_keys = {
        "threadId",
        "runId",
        "protocolVersion",
        "messages",
        "tools",
        "context",
    }
    messages = payload.get("messages") if isinstance(payload, dict) else None
    if (
        not isinstance(payload, dict)
        or set(payload) != expected_keys
        or payload.get("protocolVersion") != "1.0"
        or payload.get("tools") != []
        or payload.get("context") != []
        or not isinstance(messages, list)
        or len(messages) != 1
        or not isinstance(messages[0], dict)
        or set(messages[0]) != {"id", "role", "content"}
        or messages[0].get("role") != "user"
        or messages[0].get("content") != WORKBENCH_SMOKE_PROMPT
    ):
        raise HTTPException(
            status_code=400,
            detail="Only the fixed synthetic catalog verification prompt is supported.",
        )

    return await AGUIAdapter.dispatch_request(
        request,
        agent=get_workbench_verification_agent(),
    )
