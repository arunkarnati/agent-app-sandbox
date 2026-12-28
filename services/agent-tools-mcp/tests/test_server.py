"""Exercise the MCP tools through the SDK's in-memory MCP client."""

import unittest

from mcp import Client

from agent_tools_mcp.server import mcp


class AgentToolsMCPTests(unittest.IsolatedAsyncioTestCase):
    async def test_server_advertises_available_tools(self) -> None:
        async with Client(mcp, raise_exceptions=True) as client:
            result = await client.list_tools()

        tools = {tool.name: tool for tool in result.tools}
        self.assertEqual(
            set(tools),
            {
                "list_sample_sale_listings",
                "get_sample_sale_listing",
                "run_agent",
                "show_synthetic_status",
            },
        )
        self.assertIn(
            "record_id", tools["get_sample_sale_listing"].input_schema["properties"]
        )
        self.assertIsNotNone(tools["list_sample_sale_listings"].output_schema)

    async def test_list_tool_returns_synthetic_listing_choices(self) -> None:
        async with Client(mcp, raise_exceptions=True) as client:
            result = await client.call_tool("list_sample_sale_listings", {})

        self.assertFalse(result.is_error)
        self.assertEqual(
            result.structured_content,
            {
                "artifact_id": "sample-sale-listings-v1",
                "records": [
                    {"record_id": "LISTING-1", "title": "Cedar Ridge Craftsman"},
                    {"record_id": "LISTING-2", "title": "Willow Court Bungalow"},
                ],
            },
        )

    async def test_get_tool_returns_one_validated_synthetic_record(self) -> None:
        async with Client(mcp, raise_exceptions=True) as client:
            result = await client.call_tool(
                "get_sample_sale_listing",
                {"record_id": "LISTING-1"},
            )

        self.assertFalse(result.is_error)
        self.assertEqual(result.structured_content["record_id"], "LISTING-1")
        self.assertIs(result.structured_content["synthetic"], True)
        self.assertEqual(
            result.structured_content["data"]["title"],
            "Cedar Ridge Craftsman",
        )

    async def test_unknown_record_is_returned_as_a_useful_tool_error(self) -> None:
        async with Client(mcp, raise_exceptions=True) as client:
            result = await client.call_tool(
                "get_sample_sale_listing",
                {"record_id": "LISTING-9999"},
            )

        self.assertTrue(result.is_error)
        self.assertIn("was not found", result.content[0].text)
        self.assertIsNone(result.structured_content)


if __name__ == "__main__":
    unittest.main()
