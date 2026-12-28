import unittest

from pydantic_ai import ModelRetry

from agent_api.a2ui_update_adapter_probe import (
    A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
    A2UI_UPDATE_ADAPTER_PROBE_CATALOG_SCHEMA,
    A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
    adapt_snapshot_to_incremental_updates,
    prepare_update_adapter_trace,
)


class A2UIUpdateAdapterProbeTests(unittest.TestCase):
    def test_compiles_adapts_and_validates_synthetic_label(self) -> None:
        trace = prepare_update_adapter_trace(
            '<a2ui>\nroot = Label($/message, ariaLabel="Greeting")\n'
            '$/message = "Hello from the probe"\n</a2ui>',
            A2UI_UPDATE_ADAPTER_PROBE_CATALOG_SCHEMA,
        )

        self.assertTrue(trace["update_validation"]["valid"])
        self.assertIn("createSurface", trace["compiled_snapshot"][0])
        self.assertTrue(
            all(
                "createSurface" not in operation
                for operation in trace["adapted_operations"]
            )
        )
        self.assertEqual(
            {"updateComponents", "updateDataModel"},
            {
                next(iter(operation.keys() - {"version"}))
                for operation in trace["adapted_operations"]
            },
        )
        components_update, data_update = trace["adapted_operations"]
        self.assertEqual(
            A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
            components_update["updateComponents"]["surfaceId"],
        )
        self.assertEqual(
            "root", components_update["updateComponents"]["components"][0]["id"]
        )
        self.assertEqual(
            A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
            data_update["updateDataModel"]["surfaceId"],
        )
        self.assertEqual("/", data_update["updateDataModel"]["path"])
        self.assertEqual(
            {"message": "Hello from the probe"},
            data_update["updateDataModel"]["value"],
        )

    def test_rejects_surface_lifecycle_updates(self) -> None:
        with self.assertRaisesRegex(ValueError, "Only createSurface"):
            adapt_snapshot_to_incremental_updates(
                [
                    {
                        "version": "1.0",
                        "createSurface": {
                            "surfaceId": A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
                            "catalogId": A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
                            "components": [{"id": "root", "component": "Label"}],
                        },
                    },
                    {
                        "version": "1.0",
                        "deleteSurface": {
                            "surfaceId": A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID
                        },
                    },
                ],
                catalog_id=A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
            )

    def test_rejects_snapshot_for_a_different_catalog(self) -> None:
        snapshot = [
            {
                "version": "1.0",
                "createSurface": {
                    "surfaceId": A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
                    "catalogId": "https://example.test/a2ui/catalogs/other/v1",
                    "components": [
                        {"id": "root", "component": "Label", "text": "Hello"}
                    ],
                },
            }
        ]

        with self.assertRaisesRegex(ValueError, "must use catalog"):
            adapt_snapshot_to_incremental_updates(
                snapshot,
                catalog_id=A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
            )

    def test_invalid_catalog_component_returns_model_retry(self) -> None:
        with self.assertRaisesRegex(ModelRetry, "Correct the Label source"):
            prepare_update_adapter_trace(
                '<a2ui>\nroot = Text("Hello")\n</a2ui>',
                A2UI_UPDATE_ADAPTER_PROBE_CATALOG_SCHEMA,
            )


if __name__ == "__main__":
    unittest.main()
