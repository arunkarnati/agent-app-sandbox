import json
import unittest

from pydantic_ai import ModelRetry
from pydantic_ai.messages import ModelRequest, ToolReturnPart

from agent_api.a2ui_incremental_express_probe import (
    A2UI_INCREMENTAL_EXPRESS_TOOL_NAME,
    prepare_incremental_express_trace,
)


def _history(trace: dict[str, object]) -> list[ModelRequest]:
    return [
        ModelRequest(
            parts=[
                ToolReturnPart(
                    tool_name=A2UI_INCREMENTAL_EXPRESS_TOOL_NAME,
                    content=json.dumps(trace),
                )
            ]
        )
    ]


def _operation_kind(operation: dict[str, object]) -> str:
    return next(key for key in operation if key != "version")


class A2UIIncrementalExpressProbeTests(unittest.TestCase):
    def test_initial_source_updates_the_frontend_owned_surface(self) -> None:
        trace = prepare_incremental_express_trace(
            '<a2ui>surface("incremental-express-surface", update=true)\n'
            'root = Text($/status)\n$/status = "Ready"</a2ui>',
            [],
        )

        self.assertEqual("initial", trace["mode"])
        self.assertEqual(
            ["updateComponents", "updateDataModel"],
            [_operation_kind(operation) for operation in trace["emitted_operations"]],
        )
        self.assertTrue(trace["validation"]["valid"])

    def test_follow_up_data_edit_emits_only_data_update(self) -> None:
        initial = prepare_incremental_express_trace(
            '<a2ui>surface("incremental-express-surface", update=true)\n'
            'root = Text($/status)\n$/status = "Ready"</a2ui>',
            [],
        )

        trace = prepare_incremental_express_trace(
            '<a2ui>surface(update=true)\n$/status = "Connected"</a2ui>',
            _history(initial),
        )

        self.assertEqual("update", trace["mode"])
        self.assertEqual(
            "updateDataModel", _operation_kind(trace["emitted_operations"][0])
        )
        self.assertEqual(
            "/status",
            trace["emitted_operations"][0]["updateDataModel"]["path"],
        )
        self.assertTrue(trace["validation"]["valid"])

    def test_follow_up_addition_and_removal_are_direct_component_updates(self) -> None:
        initial = prepare_incremental_express_trace(
            '<a2ui>surface("incremental-express-surface", update=true)\n'
            'root = Column([status])\nstatus = Text("Ready")</a2ui>',
            [],
        )
        added = prepare_incremental_express_trace(
            "<a2ui>surface(update=true)\nroot = Column([status, notice])\n"
            'notice = Text("Verified")</a2ui>',
            _history(initial),
        )
        removed = prepare_incremental_express_trace(
            "<a2ui>surface(update=true)\nroot = Column([status])</a2ui>",
            _history(initial) + _history(added),
        )

        added_components = added["emitted_operations"][0]["updateComponents"][
            "components"
        ]
        self.assertEqual(["root", "notice"], [item["id"] for item in added_components])
        self.assertEqual(
            "updateComponents", _operation_kind(removed["emitted_operations"][0])
        )
        self.assertEqual(
            ["status"],
            removed["emitted_operations"][0]["updateComponents"]["components"][0][
                "children"
            ],
        )
        self.assertTrue(removed["validation"]["valid"])

    def test_rejects_updates_to_a_different_surface(self) -> None:
        source = (
            '<a2ui>surface("other-surface", update=true)\nroot = Text("Ready")</a2ui>'
        )

        with self.assertRaisesRegex(ModelRetry, "incremental-express-surface"):
            prepare_incremental_express_trace(source, [])

    def test_rejects_create_surface_for_the_frontend_owned_surface(self) -> None:
        with self.assertRaisesRegex(ModelRetry, "browser owns this surface"):
            prepare_incremental_express_trace('<a2ui>root = Text("Ready")</a2ui>', [])


if __name__ == "__main__":
    unittest.main()
