import unittest

from fastapi.testclient import TestClient

from agent_api.agent_catalog import AGENT_ROUTES
from agent_api.main import app


class AgentToolWorkbenchTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_catalog_lists_agent_tools_with_argument_schemas(self) -> None:
        response = self.client.get("/debug/agent-tools")

        self.assertEqual(response.status_code, 200)
        agents = {agent["id"]: agent for agent in response.json()["agents"]}
        self.assertTrue(
            {agent_name.value for agent_name in AGENT_ROUTES.values()}.issubset(agents)
        )
        sandbox_tools = {
            tool["name"]: tool for tool in agents["sandbox_assistant"]["tools"]
        }
        self.assertIn("decompile_a2ui_snapshot", sandbox_tools)
        self.assertIn(
            "operations",
            sandbox_tools["decompile_a2ui_snapshot"]["parameters_schema"]["properties"],
        )
        self.assertTrue(sandbox_tools["decompile_a2ui_snapshot"]["directly_invocable"])
        self.assertFalse(sandbox_tools["render_express_surface"]["directly_invocable"])
        mcp_apps = next(
            agent
            for agent in response.json()["agents"]
            if agent["id"] == "mcp_apps_demo"
        )
        self.assertEqual(mcp_apps["tools"], [])
        self.assertIn("supplied by the connected frontend", mcp_apps["catalog_note"])
        self.assertEqual(
            [tool["name"] for tool in agents["workbench_verification"]["tools"]],
            ["get_demo_catalog"],
        )

    def test_direct_invocation_returns_the_registered_tool_result(self) -> None:
        response = self.client.post(
            "/debug/agent-tools/invoke",
            json={
                "agent_id": "sandbox_assistant",
                "tool_name": "decompile_a2ui_snapshot",
                "arguments": {
                    "operations": [
                        {
                            "version": "1.0",
                            "createSurface": {
                                "surfaceId": "synthetic-summary",
                                "catalogId": "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json",
                                "components": [
                                    {
                                        "id": "root",
                                        "component": "Text",
                                        "text": {"literalString": "Summary"},
                                    }
                                ],
                            },
                        }
                    ]
                },
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("root = Text", response.json()["result"])

    def test_context_bound_tools_are_not_directly_invocable(self) -> None:
        response = self.client.post(
            "/debug/agent-tools/invoke",
            json={
                "agent_id": "sandbox_assistant",
                "tool_name": "render_express_surface",
                "arguments": {"express_source": '<a2ui>root = Text("Hi")</a2ui>'},
            },
        )

        self.assertEqual(response.status_code, 409)
        self.assertIn("active agent run context", response.json()["detail"])


if __name__ == "__main__":
    unittest.main()
