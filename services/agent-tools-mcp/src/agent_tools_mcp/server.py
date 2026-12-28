"""Compose the MCP server and its capability-specific tool groups."""

from mcp.server import MCPServer
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse

from agent_tools_mcp.configuration import debug_configuration
from agent_tools_mcp.tools.agent import register_agent_tools
from agent_tools_mcp.tools.listings import register_listing_tools
from agent_tools_mcp.tools.mcp_app_demo import create_mcp_app_demo_extension

mcp_app_demo = create_mcp_app_demo_extension()

mcp = MCPServer(
    "Agent Tools MCP",
    version="0.1.0",
    instructions=(
        "Tools for the synthetic agent-stack sandbox. Use run_agent to send a "
        "prompt to the local Pydantic AI agent; it returns readable text and "
        "summarizes A2UI output without rendering it. Listing tools return "
        "synthetic data."
    ),
    extensions=[mcp_app_demo],
)

register_listing_tools(mcp)
register_agent_tools(mcp)


def create_app() -> Starlette:
    """Build the MCP HTTP app so process-level instrumentation can wrap it."""
    return mcp.streamable_http_app(host="127.0.0.1")


@mcp.custom_route("/healthz", methods=["GET"])
async def healthz(_request: Request) -> JSONResponse:
    tools = await mcp.list_tools()
    return JSONResponse(
        {
            "status": "ok",
            "tools": [
                {"name": tool.name, "description": tool.description or ""}
                for tool in tools
            ],
        }
    )


mcp.custom_route("/debug/configuration", methods=["GET"])(debug_configuration)
