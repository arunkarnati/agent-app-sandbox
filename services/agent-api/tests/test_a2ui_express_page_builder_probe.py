import unittest

from pydantic_ai import ModelRetry

from agent_api.a2ui_direct_update_compiler import compile_direct_updates
from agent_api.a2ui_express_page_builder_probe import (
    A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
    _validate_section_scope,
)


def _scaffold_operations() -> list[dict[str, object]]:
    return [
        {
            "version": "1.0",
            "updateComponents": {
                "surfaceId": A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
                "components": [
                    {
                        "id": "root",
                        "component": "Column",
                        "children": ["section_1", "section_2"],
                    },
                    {
                        "id": "section_1",
                        "component": "Card",
                        "child": "section_1_content",
                    },
                    {
                        "id": "section_1_content",
                        "component": "Text",
                        "text": "Loading Greeting…",
                    },
                    {
                        "id": "section_2",
                        "component": "Card",
                        "child": "section_2_content",
                    },
                    {
                        "id": "section_2_content",
                        "component": "Text",
                        "text": "Loading Status…",
                    },
                ],
            },
        }
    ]


class A2UIExpressPageBuilderProbeTests(unittest.TestCase):
    def test_section_fill_compiles_direct_updates_without_remapping(self) -> None:
        result = compile_direct_updates(
            '<a2ui>surface("express-page-builder-surface", update=true)\n'
            "section_1_content = Column(children=[section_1_heading, section_1_body])\n"
            'section_1_heading = Text("Greeting")\n'
            'section_1_body = Text("Hello")</a2ui>',
            _scaffold_operations(),
            A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
        )

        updated = result.operations[0]["updateComponents"]["components"]
        self.assertEqual(
            ["section_1_content", "section_1_heading", "section_1_body"],
            [component["id"] for component in updated],
        )
        self.assertEqual(
            ["section_1_heading", "section_1_body"], updated[0]["children"]
        )
        self.assertEqual(
            ["section_1", "section_2"],
            result.state.get_surface(A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID)
            .components_model.get("root")
            .properties["children"],
        )
        self.assertTrue(result.validation["valid"])

    def test_section_scope_rejects_sibling_component_updates(self) -> None:
        with self.assertRaisesRegex(ModelRetry, "section_1_"):
            _validate_section_scope(
                [
                    {
                        "version": "1.0",
                        "updateComponents": {
                            "surfaceId": A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
                            "components": [
                                {"id": "section_2_content", "component": "Text"}
                            ],
                        },
                    }
                ],
                "section_1",
            )

    def test_section_scope_rejects_data_writes_outside_its_path(self) -> None:
        with self.assertRaisesRegex(ModelRetry, "under '/section_1'"):
            _validate_section_scope(
                [
                    {
                        "version": "1.0",
                        "updateDataModel": {
                            "surfaceId": A2UI_EXPRESS_PAGE_BUILDER_SURFACE_ID,
                            "path": "/section_2/title",
                            "value": "Unexpected",
                        },
                    }
                ],
                "section_1",
            )


if __name__ == "__main__":
    unittest.main()
