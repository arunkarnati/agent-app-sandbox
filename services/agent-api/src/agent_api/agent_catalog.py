"""Stable names used by Pydantic AI spans and LangSmith traces."""

from enum import StrEnum


class AgentName(StrEnum):
    """Canonical trace names for Agent API agents and subagents."""

    A2UI_INCREMENTAL_EXPRESS_PROBE = "a2ui_incremental_express_probe"
    A2UI_UPDATE_ADAPTER_PROBE = "a2ui_update_adapter_probe"
    A2UI_MACRO_PROBE = "a2ui_macro_probe"
    A2UI_PAGE_BUILDER = "a2ui_page_builder"
    A2UI_PAGE_REVIEWER = "a2ui_page_reviewer"
    A2UI_SECTION_DESIGNER = "a2ui_section_designer"
    A2UI_TEMPLATE_DESIGNER = "a2ui_template_designer"
    HUMAN_APPROVAL_DEMO = "human_approval_demo"
    LISTING_RESEARCH = "listing_research_agent"
    MCP_APPS_DEMO = "mcp_apps_demo"
    SANDBOX_ASSISTANT = "sandbox_assistant"
    WORKBENCH_VERIFICATION = "workbench_verification"


# Agent API routes whose HTTP server span is the root of a LangSmith trace.
AGENT_ROUTES: dict[tuple[str, str], AgentName] = {
    ("POST", "/"): AgentName.SANDBOX_ASSISTANT,
    ("POST", "/debug/a2ui-catalog-demo"): AgentName.SANDBOX_ASSISTANT,
    ("POST", "/debug/mcp-apps-demo"): AgentName.MCP_APPS_DEMO,
    ("POST", "/debug/a2ui-express-update-adapter-demo"): (
        AgentName.A2UI_UPDATE_ADAPTER_PROBE
    ),
    (
        "POST",
        "/debug/a2ui-express-incremental-demo",
    ): AgentName.A2UI_INCREMENTAL_EXPRESS_PROBE,
    ("POST", "/debug/a2ui-express-page-builder-demo"): AgentName.A2UI_PAGE_BUILDER,
    ("POST", "/debug/a2ui-macros-demo"): AgentName.A2UI_MACRO_PROBE,
    ("POST", "/debug/human-in-the-loop"): AgentName.HUMAN_APPROVAL_DEMO,
    ("POST", "/debug/workbench-run"): AgentName.WORKBENCH_VERIFICATION,
}
