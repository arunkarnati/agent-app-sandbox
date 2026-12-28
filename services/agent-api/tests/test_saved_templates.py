import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from agent_api.saved_template_api import create_saved_template_router
from agent_api.saved_template_models import (
    SavedTemplateError,
    SavedTemplateNameConflictError,
)
from agent_api.saved_template_repository import SQLiteSavedTemplateRepository
from agent_api.saved_templates import (
    SavedTemplateService,
)


class SavedTemplateServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database_path = Path(self.temp_dir.name) / "templates.sqlite3"
        self.repository = SQLiteSavedTemplateRepository(self.database_path)
        self.service = SavedTemplateService(self.repository)

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_listing_empty_repository_does_not_create_a_database(self) -> None:
        self.assertEqual(self.service.list_templates(), [])
        self.assertFalse(self.database_path.exists())

    def test_v1_template_round_trip_hydrates_fresh_data_only(self) -> None:
        template = self.service.save(
            "Template v1.0", _operations("1.0", include_seed_data=True)
        )
        self.assertEqual(template.protocol_version, "1.0")
        self.assertEqual(template.required_data_paths, ["/title"])
        self.assertNotIn("First record data", template.express_source)

        with (
            closing(sqlite3.connect(self.database_path)) as connection,
            connection,
        ):
            stored_source = connection.execute(
                "SELECT express_source FROM saved_templates WHERE template_id = ?",
                (template.template_id,),
            ).fetchone()[0]
        self.assertNotIn("First record data", stored_source)

        rendered = self.service.render(
            template.template_id, {"title": "Second record data"}
        )
        self.assertEqual(rendered["a2ui_operations"][-1]["version"], "1.0")
        self.assertEqual(
            rendered["a2ui_operations"][-1]["updateDataModel"]["value"],
            {"title": "Second record data"},
        )

    def test_v0_9_surface_cannot_be_saved(self) -> None:
        with self.assertRaisesRegex(SavedTemplateError, "only A2UI v1.0"):
            self.service.save("Legacy surface", _operations("v0.9"))

    def test_duplicate_name_and_missing_hydration_are_rejected(self) -> None:
        template = self.service.save(
            "Reusable card", _operations("1.0", include_seed_data=True)
        )
        with self.assertRaises(SavedTemplateNameConflictError):
            self.service.save(
                "reusable card", _operations("1.0", include_seed_data=True)
            )
        with self.assertRaises(SavedTemplateError):
            self.service.render(template.template_id, {})

    def test_mixed_protocol_operations_are_rejected(self) -> None:
        operations = _operations("1.0", include_seed_data=True)
        operations[-1] = {**operations[-1], "version": "v0.9"}
        with self.assertRaises(SavedTemplateError):
            self.service.save("Mixed versions", operations)


class SavedTemplateApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.repository = SQLiteSavedTemplateRepository(
            Path(self.temp_dir.name) / "templates.sqlite3"
        )
        app = FastAPI()
        app.include_router(
            create_saved_template_router(SavedTemplateService(self.repository))
        )
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_create_list_and_render_template_through_http_contract(self) -> None:
        create_response = self.client.post(
            "/saved-templates",
            json={"name": "API template", "a2ui_operations": _operations("1.0")},
        )
        self.assertEqual(create_response.status_code, 200)
        template = create_response.json()["template"]

        list_response = self.client.get("/saved-templates")
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(list_response.json()["templates"], [template])

        render_response = self.client.post(
            "/saved-templates/render",
            json={
                "template_id": template["template_id"],
                "hydration_data": {"title": "Fresh API data"},
            },
        )
        self.assertEqual(render_response.status_code, 200)
        self.assertEqual(
            render_response.json()["a2ui_operations"][-1]["updateDataModel"]["value"],
            {"title": "Fresh API data"},
        )

    def test_seeded_examples_are_listed_once_and_can_render_fresh_data(self) -> None:
        app = FastAPI()
        app.include_router(
            create_saved_template_router(
                SavedTemplateService(self.repository), seed_examples=True
            )
        )
        client = TestClient(app)

        first_templates = client.get("/saved-templates").json()["templates"]
        second_templates = client.get("/saved-templates").json()["templates"]

        self.assertEqual(
            {template["name"] for template in first_templates},
            {"Starter: Project status card", "Starter: Review card"},
        )
        self.assertEqual(second_templates, first_templates)

        hydration_by_name = {
            "Starter: Project status card": {
                "title": "Cedar Workspace",
                "summary": "Synthetic status summary.",
                "status": "Ready for review",
            },
            "Starter: Review card": {
                "title": "Quarterly review",
                "owner": "Morgan Lee",
                "decision": "Needs review",
                "next_step": "Confirm the sample workflow.",
            },
        }
        for template in first_templates:
            with self.subTest(template=template["name"]):
                response = client.post(
                    "/saved-templates/render",
                    json={
                        "template_id": template["template_id"],
                        "hydration_data": hydration_by_name[template["name"]],
                    },
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(
                    response.json()["a2ui_operations"][-1]["updateDataModel"]["value"],
                    hydration_by_name[template["name"]],
                )

    def test_api_maps_invalid_conflict_and_missing_template_errors(self) -> None:
        invalid_response = self.client.post(
            "/saved-templates", json={"name": "", "a2ui_operations": []}
        )
        self.assertEqual(invalid_response.status_code, 422)

        first_response = self.client.post(
            "/saved-templates",
            json={"name": "Repeated", "a2ui_operations": _operations("1.0")},
        )
        self.assertEqual(first_response.status_code, 200)
        duplicate_response = self.client.post(
            "/saved-templates",
            json={"name": "repeated", "a2ui_operations": _operations("1.0")},
        )
        self.assertEqual(duplicate_response.status_code, 409)

        missing_response = self.client.post(
            "/saved-templates/render",
            json={"template_id": "missing", "hydration_data": {}},
        )
        self.assertEqual(missing_response.status_code, 404)

    def test_api_rejects_v0_9_persistence_with_explicit_error(self) -> None:
        response = self.client.post(
            "/saved-templates",
            json={"name": "Legacy surface", "a2ui_operations": _operations("v0.9")},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("only A2UI v1.0", response.json()["detail"])


def _operations(
    protocol_version: str, *, include_seed_data: bool = False
) -> list[dict[str, object]]:
    if protocol_version == "v0.9":
        catalog_id = "https://a2ui.org/specification/v0_9/basic_catalog.json"
        binding = {"path": "/title"}
    else:
        catalog_id = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json"
        binding = {"@path": "/title"}
    operations: list[dict[str, object]] = [
        {
            "version": protocol_version,
            "createSurface": {"surfaceId": "test-surface", "catalogId": catalog_id},
        },
        {
            "version": protocol_version,
            "updateComponents": {
                "surfaceId": "test-surface",
                "components": [
                    {"id": "root", "component": "Card", "child": "title"},
                    {"id": "title", "component": "Text", "text": binding},
                ],
            },
        },
    ]
    if include_seed_data:
        operations.append(
            {
                "version": protocol_version,
                "updateDataModel": {
                    "surfaceId": "test-surface",
                    "path": "/",
                    "value": {"title": "First record data"},
                },
            }
        )

    return operations


if __name__ == "__main__":
    unittest.main()
