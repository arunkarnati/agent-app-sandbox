"""Tests for the artifact-to-template adapter used by the demo agent."""

import json
import unittest
from pathlib import Path

from listing_data.artifacts import (
    SALE_LISTING_FIELDS,
    load_sale_listing_artifact,
)

from agent_api.a2ui_compiler import (
    SANDBOX_A2UI_CATALOG_ID,
    SANDBOX_A2UI_SURFACE_ID,
    compile_express_source,
)
from agent_api.a2ui_template_service import (
    A2UITemplateService,
    A2UITemplateServiceConfig,
)
from agent_api.sale_listing_templates import SaleListingTemplateAdapter


def build_template_source(required_data_paths: tuple[str, ...]) -> str:
    fields = [path.removeprefix("/") for path in required_data_paths]
    component_names = ", ".join(fields)
    text_components = "\n".join(
        f'{field} = Text($/{field}, variant="caption")' for field in fields
    )
    return "\n".join(
        [
            "<a2ui>",
            "root = Card(content)",
            f"content = Column([{component_names}])",
            text_components,
            "</a2ui>",
        ]
    )


class SaleListingTemplateAdapterTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        service = A2UITemplateService(
            A2UITemplateServiceConfig(
                catalog_id=SANDBOX_A2UI_CATALOG_ID,
                protocol_version="1.0",
                template_version="3.0.0",
            ),
            compiler=compile_express_source,
        )
        self.adapter = SaleListingTemplateAdapter(service)

    async def test_generated_template_reuses_two_artifact_records(self) -> None:
        generated_paths: list[tuple[str, ...]] = []

        async def generate_source(
            _description: str,
            required_data_paths: tuple[str, ...],
            _feedback: str | None,
        ) -> str:
            generated_paths.append(required_data_paths)
            return build_template_source(required_data_paths)

        first_artifact = load_sale_listing_artifact(
            "sample-sale-listings-v1", "LISTING-1"
        )
        next_artifact = load_sale_listing_artifact(
            "sample-sale-listings-v1", "LISTING-2"
        )

        first = await self.adapter.prepare_generated(
            template_key="sale-listing-card",
            template_description="Compact sale-listing detail card",
            surface_id=SANDBOX_A2UI_SURFACE_ID,
            data=first_artifact.data,
            generate_source=generate_source,
            artifact_source=first_artifact.source_metadata(),
        )
        next_record = await self.adapter.prepare_generated(
            template_key="sale-listing-card",
            template_description="Compact sale-listing detail card",
            surface_id=SANDBOX_A2UI_SURFACE_ID,
            data=next_artifact.data,
            generate_source=generate_source,
            artifact_source=next_artifact.source_metadata(),
        )

        self.assertEqual(len(generated_paths), 1)
        self.assertEqual(first.scaffold_operations, next_record.scaffold_operations)
        self.assertEqual(next_record.cache_report["cache_hits"], 1)
        self.assertEqual(next_record.cache_report["designer_invocations"], 1)
        self.assertEqual(next_record.cache_report["compiler_invocations"], 1)
        self.assertEqual(
            next_record.cache_report["fresh_hydration"]["data"]["title"],
            next_artifact.data["title"],
        )
        self.assertEqual(
            next_record.cache_report["fresh_hydration"]["data"]["template_source"],
            "Model-generated template",
        )
        self.assertNotIn(
            next_artifact.data["title"], json.dumps(self.adapter.inventory())
        )

    async def test_authored_template_matches_inspector_fixture(self) -> None:
        fixture_path = (
            Path(__file__).resolve().parents[3]
            / "fixtures"
            / "a2ui"
            / "template-flow-examples"
            / "authored-sale-listing-v1.0.json"
        )
        fixture = json.loads(fixture_path.read_text(encoding="utf-8"))

        result = await self.adapter.prepare_authored(
            surface_id=SANDBOX_A2UI_SURFACE_ID,
            data=fixture["hydration_data"],
            artifact_source=fixture["source_artifact"],
        )

        self.assertEqual(result.express_source, fixture["express_source"])
        self.assertEqual(result.complete_operations, fixture["operations"])
        self.assertEqual(
            result.cache_report["fresh_hydration"]["data"]["template_source"],
            "Backend-authored template",
        )
        self.assertEqual(
            set(result.cache_report["fresh_hydration"]["data"]) - {"template_source"},
            set(SALE_LISTING_FIELDS),
        )


if __name__ == "__main__":
    unittest.main()
