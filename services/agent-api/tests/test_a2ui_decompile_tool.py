import unittest

from fastapi.testclient import TestClient
from pydantic_ai import ModelRetry

from agent_api.a2ui_agent import decompile_a2ui_snapshot
from agent_api.main import app


class A2UIDecompileToolTests(unittest.TestCase):
    def test_decompiles_structure_and_omits_hydration_data(self) -> None:
        operations = [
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
            },
            {
                "version": "1.0",
                "updateDataModel": {
                    "surfaceId": "synthetic-summary",
                    "path": "/",
                    "value": {"title": "Synthetic hydration value"},
                },
            },
        ]

        express_source = decompile_a2ui_snapshot(operations)

        self.assertIn("<a2ui>", express_source)
        self.assertIn('root = Text({literalString: "Summary"})', express_source)
        self.assertNotIn("Synthetic hydration value", express_source)

        with self.assertRaises(ModelRetry):
            decompile_a2ui_snapshot([{"version": "0.9"}])

    def test_default_agent_registers_model_callable_tool(self) -> None:
        response = TestClient(app).get("/debug/tools")

        self.assertEqual(response.status_code, 200)
        tools = response.json()["tools"]
        decompile_tool = next(
            tool for tool in tools if tool["name"] == "decompile_a2ui_snapshot"
        )
        self.assertIn("A2UI v1.0 BasicCatalog snapshot", decompile_tool["description"])


if __name__ == "__main__":
    unittest.main()
