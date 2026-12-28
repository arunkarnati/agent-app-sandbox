"""Regression signals for the shared replay and synthetic output-tool workflow."""

import unittest
from copy import deepcopy

from agent_api.a2ui_compiler import compile_express_source
from agent_api.a2ui_replay_comparison_probe import (
    CATALOG,
    SURFACE_ID,
    activity,
    history_operations,
    run_workflow,
    scenarios,
    seeded_history,
    source,
)
from agent_api.a2ui_surface_patch import (
    SurfaceState,
    section_surface_patch,
    state_from_operations,
    state_from_snapshot,
)


class ExpressWorkflowTests(unittest.TestCase):
    def test_target_snapshot_requires_a_root_component(self) -> None:
        with self.assertRaisesRegex(ValueError, "root component"):
            state_from_snapshot(
                [
                    {
                        "version": "1.0",
                        "createSurface": {
                            "surfaceId": SURFACE_ID,
                            "catalogId": CATALOG["catalogId"],
                            "components": [
                                {
                                    "id": "other",
                                    "component": "Text",
                                    "text": "Missing root",
                                }
                            ],
                        },
                    }
                ]
            )

    def test_reference_workflow_covers_real_changes_and_rejection_without_publication(
        self,
    ) -> None:
        expected = {
            "no-op": [],
            "data-removal": ["/obsolete"],
            "component-removal": [],
            "boolean-to-number": ["/value"],
            "deleted-array-slot": ["/items"],
            "sparse-array-gap": ["/items"],
            "omitted-path-root-clear": ["/title"],
            "section-type-replacement": ["/section_a"],
            "section-empty-object": ["/section_a"],
            "final-review-fragment": ["/section_a"],
            "final-review-no-op": [],
        }
        for name, history, arguments in scenarios():
            with self.subTest(case=name):
                original = deepcopy(history)
                trace = run_workflow(history, **arguments)
                self.assertEqual(history, original)
                if name.startswith("reject-"):
                    self.assertFalse(trace["accepted"])
                    self.assertIn("feedback", trace)
                    self.assertEqual(trace["events"], [])
                    self.assertEqual(trace["history"], original)
                    continue
                self.assertTrue(trace["accepted"], trace.get("feedback"))
                paths = [
                    op["updateDataModel"]["path"]
                    for op in trace["operations"]
                    if "updateDataModel" in op
                ]
                self.assertEqual(paths, expected[name])
                self.assertTrue(
                    all(
                        set(op)
                        in (
                            {"version", "updateComponents"},
                            {"version", "updateDataModel"},
                        )
                        for op in trace["operations"]
                    )
                )
                self.assertEqual(len(trace["events"]), bool(trace["operations"]))
                if name == "component-removal":
                    after = state_from_operations(history_operations(trace["history"]))
                    self.assertEqual(after.components["root"]["children"], ["first"])
                    self.assertIn("second", after.components)
                if name.startswith("section-") or name == "final-review-fragment":
                    before = state_from_operations(history_operations(original))
                    after = state_from_operations(history_operations(trace["history"]))
                    for component_id in ["root", "section_a", "section_b"]:
                        self.assertEqual(
                            after.components[component_id],
                            before.components[component_id],
                        )
                    self.assertEqual(after.data_model["section_b"], {"keep": True})
                    target = (
                        {} if name == "section-empty-object" else {"summary": "Ready"}
                    )
                    self.assertEqual(after.data_model["section_a"], target)

    def test_bad_express_can_be_corrected_using_the_same_unchanged_history(
        self,
    ) -> None:
        history = seeded_history({"title": "Ready"})
        rejected = run_workflow(history, express_source="<a2ui>root = Unknown()</a2ui>")
        self.assertFalse(rejected["accepted"])
        corrected = run_workflow(
            rejected["history"], express_source=source({"title": "Corrected"})
        )
        self.assertTrue(corrected["accepted"], corrected.get("feedback"))
        self.assertEqual(len(corrected["history"]), len(history) + 1)
        self.assertEqual(len(corrected["events"]), 1)

    def test_section_adapter_preserves_a_custom_slot_and_scopes_child_bindings(
        self,
    ) -> None:
        current = SurfaceState(
            components={
                "section_a": {
                    "id": "section_a",
                    "component": "Column",
                    "children": ["existing_slot"],
                },
                "existing_slot": {
                    "id": "existing_slot",
                    "component": "Text",
                    "text": "Loading",
                },
            }
        )
        snapshot = compile_express_source(
            '<a2ui>\nroot = Card(child=heading)\nheading = Text($/title)\n$/title = "Ready"\n</a2ui>',
            SURFACE_ID,
            CATALOG,
        )
        patch = section_surface_patch("section_a", snapshot, current, SURFACE_ID)
        components = {c["id"]: c for c in patch[0]["updateComponents"]["components"]}
        self.assertNotIn("section_a", components)
        self.assertEqual(components["existing_slot"]["child"], "section_a_heading")
        self.assertEqual(
            components["section_a_heading"]["text"], {"@path": "/section_a/title"}
        )

    def test_replay_rejects_invalid_array_and_primitive_writes(self) -> None:
        for path in ["/items/00", "/items/name", "/items/10001", "/title/name"]:
            with self.subTest(path=path), self.assertRaises(ValueError):
                state_from_operations(
                    [
                        {"updateDataModel": {"value": {"items": [], "title": "Ready"}}},
                        {"updateDataModel": {"path": path, "value": "new"}},
                    ]
                )

    def test_activity_selection_preserves_order_and_excludes_status_messages(
        self,
    ) -> None:
        first = [{"updateDataModel": {"value": {"title": "First"}}}]
        last = [{"updateDataModel": {"path": "/title", "value": "Last"}}]
        history = [
            activity(first),
            {"activityType": "status", "content": {}},
            activity(last),
        ]
        state = state_from_operations(history_operations(history))
        self.assertEqual(state.data_model, {"title": "Last"})


if __name__ == "__main__":
    unittest.main()
