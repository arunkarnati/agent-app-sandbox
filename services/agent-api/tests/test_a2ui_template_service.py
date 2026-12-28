"""Tests for protocol-level A2UI template compilation and hydration."""

import json
import unittest

from agent_api.a2ui_compiler import compile_express_source
from agent_api.a2ui_template_service import (
    A2UITemplateService,
    A2UITemplateServiceConfig,
    TemplateRender,
)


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


class A2UITemplateServiceTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.service = A2UITemplateService(
            A2UITemplateServiceConfig(
                catalog_id="test-catalog",
                protocol_version="1.0",
                template_version="test-version",
            ),
            compiler=compile_express_source,
        )

    async def test_generated_template_reuses_structure_for_new_values(self) -> None:
        generated_requests: list[tuple[str, tuple[str, ...]]] = []

        async def generate_source(
            description: str,
            required_data_paths: tuple[str, ...],
            _feedback: str | None,
        ) -> str:
            generated_requests.append((description, required_data_paths))
            return build_template_source(required_data_paths)

        first_data = {
            "project": "Cinder Works",
            "health": "Stable",
            "next_step": "Review staging metrics",
        }
        next_data = {
            "project": "Harbor Lab",
            "health": "Needs review",
            "next_step": "Confirm sample workflow",
        }
        description = "A compact project health card"
        request = {
            "template_key": "project_health",
            "template_description": description,
            "default_selection_key": "project-card",
            "surface_id": "test-surface",
            "generate_source": generate_source,
        }

        first = await self.service.prepare_generated_template(
            **request,
            data=first_data,
        )
        next_record = await self.service.prepare_generated_template(
            **request,
            data=next_data,
        )

        self.assertEqual(
            generated_requests,
            [
                (
                    description,
                    ("/health", "/next_step", "/project"),
                )
            ],
        )
        self.assertEqual(
            first.cache_report["template_id"], next_record.cache_report["template_id"]
        )
        self.assertEqual(first.cache_report["designer_invocations"], 1)
        self.assertEqual(next_record.cache_report["designer_invocations"], 1)
        self.assertEqual(first.cache_report["compiler_invocations"], 1)
        self.assertEqual(next_record.cache_report["compiler_invocations"], 1)
        self.assertEqual(first.cache_report["cache_misses"], 1)
        self.assertEqual(next_record.cache_report["cache_hits"], 1)
        self.assertEqual(first.express_source, next_record.express_source)

        inventory = self.service.inventory()
        self.assertEqual(len(inventory), 1)
        self.assertEqual(inventory[0]["cache_hits"], 1)
        self.assertEqual(inventory[0]["cache_misses"], 1)
        self.assertNotIn("Harbor Lab", json.dumps(inventory))
        self.assertEqual(
            next_record.cache_report["fresh_hydration"]["data"],
            next_data,
        )
        self.assertEqual(first.scaffold_operations, next_record.scaffold_operations)
        create_surface = next(
            operation["createSurface"]
            for operation in first.scaffold_operations
            if "createSurface" in operation
        )
        self.assertEqual(create_surface["surfaceId"], "test-surface")
        self.assertEqual(
            next_record.hydration_operations[0]["updateDataModel"]["surfaceId"],
            "test-surface",
        )
        self.assertNotIn("Cinder Works", first.express_source or "")
        self.assertNotIn("Harbor Lab", json.dumps(next_record.scaffold_operations))
        self.assertFalse(next_record.cache_report["cached_entity_data"])

        second_surface = await self.service.prepare_generated_template(
            **{**request, "surface_id": "another-surface"},
            data=next_data,
        )
        second_create_surface = next(
            operation["createSurface"]
            for operation in second_surface.scaffold_operations
            if "createSurface" in operation
        )
        self.assertEqual(second_create_surface["surfaceId"], "another-surface")
        self.assertEqual(
            second_surface.hydration_operations[0]["updateDataModel"]["surfaceId"],
            "another-surface",
        )
        self.assertEqual(second_surface.cache_report["cache_misses"], 1)
        self.assertEqual(len(self.service.inventory()), 2)

    async def test_generated_cache_identity_includes_description_and_fields(
        self,
    ) -> None:
        generated_requests: list[tuple[str, tuple[str, ...]]] = []

        async def generate_source(
            description: str,
            required_data_paths: tuple[str, ...],
            _feedback: str | None,
        ) -> str:
            generated_requests.append((description, required_data_paths))
            return build_template_source(required_data_paths)

        shared = {
            "template_key": "project-health",
            "default_selection_key": "project-card",
            "surface_id": "test-surface",
            "generate_source": generate_source,
        }
        first = await self.service.prepare_generated_template(
            **shared,
            template_description="A compact project health card",
            data={"project": "Cinder Works", "health": "Stable"},
        )
        second = await self.service.prepare_generated_template(
            **shared,
            template_description="A compact release readiness card",
            data={"project": "Cinder Works", "release": "Ready"},
        )

        self.assertNotEqual(
            first.cache_report["template_id"], second.cache_report["template_id"]
        )
        self.assertEqual(len(generated_requests), 2)
        self.assertEqual(
            second.cache_report["fresh_hydration"]["data"]["release"], "Ready"
        )

    async def test_generated_source_retries_with_validation_feedback(self) -> None:
        feedbacks: list[str | None] = []

        async def generate_source(
            _description: str,
            required_data_paths: tuple[str, ...],
            feedback: str | None,
        ) -> str:
            feedbacks.append(feedback)
            if feedback is None:
                return build_template_source(("/title",))
            return build_template_source(required_data_paths)

        result = await self.service.prepare_generated_template(
            template_key="listing-card",
            template_description="A listing card",
            default_selection_key="listing-card",
            surface_id="test-surface",
            data={"title": "Synthetic Home", "status": "Active"},
            generate_source=generate_source,
        )

        self.assertEqual(len(feedbacks), 2)
        self.assertIsNone(feedbacks[0])
        self.assertIn("/status", feedbacks[1] or "")
        self.assertEqual(result.cache_report["designer_invocations"], 2)
        self.assertEqual(result.cache_report["compiler_invocations"], 2)
        self.assertEqual(result.cache_report["cache_misses"], 1)

    async def test_authored_source_is_loaded_once_for_different_data(self) -> None:
        source_reads = 0
        fields = ("title", "status")
        source = build_template_source(("/title", "/status"))

        def load_source() -> str:
            nonlocal source_reads
            source_reads += 1
            return source

        async def render(title: str, status: str) -> TemplateRender:
            return await self.service.prepare_authored_template(
                template_id="authored-card",
                default_selection_key="authored-card",
                surface_id="test-surface",
                required_data_fields=fields,
                data={"title": title, "status": status},
                load_source=load_source,
            )

        first = await render("First", "Active")
        second = await render("Second", "Pending")

        self.assertEqual(source_reads, 1)
        self.assertEqual(first.scaffold_operations, second.scaffold_operations)
        self.assertEqual(second.cache_report["compiler_invocations"], 1)
        self.assertEqual(second.cache_report["designer_invocations"], 0)
        self.assertEqual(second.cache_report["cache_hits"], 1)


if __name__ == "__main__":
    unittest.main()
