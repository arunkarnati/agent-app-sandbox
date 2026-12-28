import unittest

from pydantic_ai import ModelRetry

from agent_api.a2ui_agent import (
    A2UI_PROBE_CATALOG_ID,
    A2UI_PROBE_CATALOG_SCHEMA,
    compile_and_validate_express_source,
)
from agent_api.a2ui_compiler import compile_express_source
from agent_api.a2ui_snapshot_validator import validate_a2ui_snapshot

CATALOG_ID = A2UI_PROBE_CATALOG_ID
LABEL_CATALOG = A2UI_PROBE_CATALOG_SCHEMA


class A2UICustomCatalogTests(unittest.TestCase):
    def test_agent_compiles_and_validates_against_its_request_catalog(self) -> None:
        operations, validation = compile_and_validate_express_source(
            '<a2ui>\nroot = Label("Hello", ariaLabel="Greeting")\n</a2ui>',
            surface_id="custom-catalog-probe",
            catalog_schema=LABEL_CATALOG,
        )

        self.assertTrue(validation["valid"], validation["errors"])
        self.assertEqual(operations[0]["createSurface"]["catalogId"], CATALOG_ID)
        self.assertEqual(
            operations[0]["createSurface"]["components"][0]["component"], "Label"
        )

    def test_agent_turns_catalog_compile_errors_into_model_retry(self) -> None:
        with self.assertRaises(ModelRetry):
            compile_and_validate_express_source(
                '<a2ui>\nroot = Text("Hello")\n</a2ui>',
                surface_id="custom-catalog-probe",
                catalog_schema=LABEL_CATALOG,
            )

    def test_compiler_accepts_a_request_scoped_v1_catalog(self) -> None:
        operations = compile_express_source(
            '<a2ui>\nroot = Label("Hello", ariaLabel="Greeting")\n</a2ui>',
            surface_id="custom-catalog-probe",
            catalog_schema=LABEL_CATALOG,
        )

        create_surface = operations[0]["createSurface"]
        self.assertEqual(create_surface["catalogId"], CATALOG_ID)
        self.assertEqual(create_surface["components"][0]["component"], "Label")
        self.assertEqual(create_surface["components"][0]["ariaLabel"], "Greeting")

    def test_snapshot_validator_uses_a_request_scoped_catalog(self) -> None:
        operations = [
            {
                "version": "1.0",
                "createSurface": {
                    "surfaceId": "custom-catalog-probe",
                    "catalogId": CATALOG_ID,
                    "components": [
                        {"id": "root", "component": "Label", "text": "Hello"}
                    ],
                },
            }
        ]

        result = validate_a2ui_snapshot(operations, LABEL_CATALOG)

        self.assertTrue(result["valid"], result["errors"])
        self.assertEqual(result["surface_ids"], ["custom-catalog-probe"])

    def test_snapshot_validator_rejects_components_outside_the_catalog(self) -> None:
        operations = [
            {
                "version": "1.0",
                "createSurface": {
                    "surfaceId": "custom-catalog-probe",
                    "catalogId": CATALOG_ID,
                    "components": [
                        {"id": "root", "component": "Text", "text": "Hello"}
                    ],
                },
            }
        ]

        result = validate_a2ui_snapshot(operations, LABEL_CATALOG)

        self.assertFalse(result["valid"])
        self.assertTrue(result["errors"])


if __name__ == "__main__":
    unittest.main()
