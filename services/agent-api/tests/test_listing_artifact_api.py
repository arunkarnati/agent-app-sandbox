"""Tests for the agent API's listing selector endpoint."""

import unittest

from fastapi.testclient import TestClient

from agent_api.a2ui_compiler import compile_express_source
from agent_api.main import app


class SaleListingArtifactRouteTests(unittest.TestCase):
    def test_records_endpoint_returns_select_options(self) -> None:
        response = TestClient(app).get("/artifacts/sample-sale-listings-v1/records")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "artifact_id": "sample-sale-listings-v1",
                "records": [
                    {"record_id": "LISTING-1", "title": "Cedar Ridge Craftsman"},
                    {"record_id": "LISTING-2", "title": "Willow Court Bungalow"},
                ],
            },
        )

    def test_authored_template_source_endpoint_lists_packaged_templates(self) -> None:
        response = TestClient(app).get("/debug/authored-template-sources")

        self.assertEqual(response.status_code, 200)
        templates = response.json()["templates"]
        self.assertEqual(
            [template["template_id"] for template in templates],
            ["authored-sale-listing", "authored-sale-listing-compact"],
        )
        templates_by_id = {template["template_id"]: template for template in templates}
        self.assertIn(
            "property_details = Text($/property_details",
            templates_by_id["authored-sale-listing"]["express_source"],
        )
        self.assertIn(
            "Column([title, status, price, location, description, template_source])",
            templates_by_id["authored-sale-listing-compact"]["express_source"],
        )

        for template in templates:
            self.assertEqual(template["source_type"], "authored")
            self.assertIn("title = Text($/title)", template["express_source"])
            self.assertNotIn("Cedar Ridge Craftsman", template["express_source"])
            self.assertTrue(compile_express_source(template["express_source"]))


if __name__ == "__main__":
    unittest.main()
