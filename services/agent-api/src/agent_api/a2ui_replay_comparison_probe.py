"""Deterministic Express workflow comparison using synthetic activity history.

Run through scripts/compare_a2ui_replay.py to compare the locked SDK with a
candidate in a transient uv overlay. No model, credentials, or browser required.
"""

import argparse
import inspect
import json
import logging
from copy import deepcopy
from enum import Enum
from importlib.metadata import version
from typing import Any

from a2ui.core.schema import ProtocolVersion
from a2ui.processor.catalog_providers import InMemoryCatalogProvider
from a2ui.utils import RendererState

from agent_api.a2ui_compiler import compile_express_source
from agent_api.a2ui_surface_patch import (
    SurfaceState,
    diff_surface_states,
    section_surface_patch,
    state_from_operations,
    state_from_snapshot,
)

SURFACE_ID = "replay-comparison-surface"
CATALOG = {
    "protocolVersion": "1.0",
    "catalogId": "https://example.test/a2ui/catalogs/replay/v1",
    "components": {
        "Text": {
            "type": "object",
            "properties": {
                "component": {"const": "Text"},
                "text": {
                    "anyOf": [{"type": "string"}, {"$ref": "#/$defs/DataBinding"}]
                },
            },
            "required": ["component", "text"],
            "additionalProperties": False,
        },
        "Column": {
            "type": "object",
            "properties": {
                "component": {"const": "Column"},
                "children": {"$ref": "#/$defs/ChildList"},
            },
            "required": ["component", "children"],
            "additionalProperties": False,
        },
        "Card": {
            "type": "object",
            "properties": {
                "component": {"const": "Card"},
                "child": {"$ref": "#/$defs/Child"},
            },
            "required": ["component", "child"],
            "additionalProperties": False,
        },
    },
}


def activity(operations: list[dict[str, Any]]) -> dict[str, Any]:
    """Build one synthetic accepted AG-UI surface activity."""
    return {"activityType": "a2ui-surface", "content": {"a2ui_operations": operations}}


def history_operations(history: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Select only accepted surface activities, in their original order."""
    return [
        operation
        for item in history
        if item.get("activityType") == "a2ui-surface"
        for operation in item["content"]["a2ui_operations"]
    ]


def renderer_state() -> RendererState:
    """Build a local renderer mirror without publishing lifecycle messages."""
    catalog = InMemoryCatalogProvider(
        CATALOG, protocol_version=ProtocolVersion.V1_0
    ).load()
    if "assume_unknown_surfaces" in inspect.signature(RendererState).parameters:
        state = RendererState(
            [catalog],
            assume_unknown_surfaces=True,
            surface_catalog_ids={SURFACE_ID: CATALOG["catalogId"]},
        )
    else:
        state = RendererState([catalog])
        # This local shell is never published or added to activity history.
        state.apply(
            [
                {
                    "version": "1.0",
                    "createSurface": {
                        "surfaceId": SURFACE_ID,
                        "catalogId": CATALOG["catalogId"],
                    },
                }
            ]
        )
    return state


def sdk_replay(operations: list[dict[str, Any]]) -> SurfaceState:
    """Read SDK state while keeping compatibility setup visible in the probe."""
    state = renderer_state()
    if operations:
        state.apply(operations)
    surface = state.get_surface(SURFACE_ID)
    if surface is None:
        return SurfaceState()
    return SurfaceState(
        components={
            key: {
                "id": key,
                "component": component.type,
                **deepcopy(component.properties),
            }
            for key, component in surface.components_model.entries
        },
        data_model=deepcopy(surface.data_model.get("/")),
    )


def validate_updates(
    history: list[dict[str, Any]], patches: list[dict[str, Any]]
) -> None:
    """Validate new updates against accepted history without rechecking old orphans."""
    for operation in patches:
        keys = set(operation)
        if keys not in (
            {"version", "updateComponents"},
            {"version", "updateDataModel"},
        ):
            raise ValueError("Only incremental updates may be published.")
        kind = next(key for key in keys if key != "version")
        if operation["version"] != "1.0" or operation[kind]["surfaceId"] != SURFACE_ID:
            raise ValueError("Unexpected output version or surface.")
    state = renderer_state()
    previous = history_operations(history)
    if previous:
        state.apply(previous)
        # These components already reached the renderer in earlier activities.
        # Unlinking an old record must not count as a newly orphaned component.
        state.mark_checked(state.surface_ids)
    if patches:
        state.apply(patches)
        state.check_topology(state.surface_ids)


def run_workflow(
    history: list[dict[str, Any]],
    *,
    engine: str = "reference",
    express_source: str | None = None,
    section_id: str | None = None,
    section_fragments: list[dict[str, str]] | None = None,
    allowed_section_ids: list[str] | None = None,
) -> dict[str, Any]:
    """Replay, compile, diff/scope, validate, then record a synthetic publication."""
    stages = ["input-checks"]
    result: dict[str, Any] = {
        "accepted": False,
        "stages": stages,
        "events": [],
        "history": deepcopy(history),
        "operations": [],
    }
    try:
        if (express_source is None) == (section_fragments is None):
            raise ValueError("Supply exactly one source form.")
        if allowed_section_ids is not None and express_source is not None:
            raise ValueError("Final review requires section_fragments.")
        stages.extend(["request-catalog", "replay-activities"])
        operations = history_operations(history)
        replay = state_from_operations if engine == "reference" else sdk_replay
        current = replay(operations)
        result["current_state"] = {
            "components": deepcopy(current.components),
            "data_model": deepcopy(current.data_model),
        }
        patches: list[dict[str, Any]] = []
        snapshots = []
        if express_source is not None:
            inputs = [(section_id, express_source)]
        else:
            if allowed_section_ids is None:
                raise ValueError("Section fragments require final-review mode.")
            inputs = [
                (item["section_id"], item["express_source"])
                for item in section_fragments
            ]
        seen: set[str] = set()
        for scoped_id, source in inputs:
            if section_fragments is not None:
                if scoped_id not in allowed_section_ids:
                    raise ValueError("Section ID is outside the whitelist.")
                if scoped_id in seen:
                    raise ValueError("Duplicate section ID.")
                seen.add(scoped_id)
            stages.append("compile-target")
            snapshot = compile_express_source(source, SURFACE_ID, CATALOG)
            snapshots.append(snapshot)
            surfaces = [
                item["createSurface"] for item in snapshot if "createSurface" in item
            ]
            if (
                len(surfaces) != 1
                or surfaces[0]["surfaceId"] != SURFACE_ID
                or surfaces[0]["catalogId"] != CATALOG["catalogId"]
            ):
                raise ValueError("Unexpected compiler surface/catalog identity.")
            target = state_from_snapshot(snapshot)
            stages.append("scope-section" if scoped_id else "diff-page")
            patches.extend(
                section_surface_patch(scoped_id, snapshot, current, SURFACE_ID)
                if scoped_id
                else diff_surface_states(current, target, SURFACE_ID)
            )
        stages.append("validate-updates")
        validate_updates(history, patches)
        result.update(accepted=True, snapshots=snapshots, operations=patches)
        if patches:
            stages.append("publish-and-record")
            result["events"] = [activity(patches)]
            result["history"].append(activity(patches))
        else:
            stages.append("no-op")
    except Exception as error:
        result["feedback"] = f"{type(error).__name__}: {error}"
    return result


def source(data: dict[str, Any]) -> str:
    """Use stable components so replay differences cannot hide behind ID changes."""
    assignments = "\n".join(
        f"$/{key} = {json.dumps(value)}" for key, value in data.items()
    )
    return f'<a2ui>\nroot = Text("Synthetic page")\n{assignments}\n</a2ui>'


def seeded_history(data: dict[str, Any]) -> list[dict[str, Any]]:
    """Prepare history through the same validated compilation boundary."""
    initial = run_workflow([], express_source=source(data))
    if not initial["accepted"]:
        raise ValueError(initial.get("feedback"))
    return initial["history"]


def scenarios() -> list[tuple[str, list[dict[str, Any]], dict[str, Any]]]:
    """Cover normal changes, replay edge cases, section boundaries, and rejection."""
    basic = seeded_history({"title": "Ready", "obsolete": "Remove"})
    cases = [
        (
            "no-op",
            basic,
            {"express_source": source({"title": "Ready", "obsolete": "Remove"})},
        ),
        ("data-removal", basic, {"express_source": source({"title": "Ready"})}),
        (
            "boolean-to-number",
            seeded_history({"value": True}),
            {"express_source": source({"value": 1})},
        ),
    ]
    initial_components = '<a2ui>\nroot = Column(children=[first, second])\nfirst = Text("Keep")\nsecond = Text("Remove")\n</a2ui>'
    initial = run_workflow([], express_source=initial_components)
    if not initial["accepted"]:
        raise ValueError(initial.get("feedback"))
    cases.append(
        (
            "component-removal",
            initial["history"],
            {
                "express_source": '<a2ui>\nroot = Column(children=[first])\nfirst = Text("Keep")\n</a2ui>'
            },
        )
    )
    for label, path, value, target in [
        ("deleted-array-slot", "/items/0", None, [None, "second"]),
        ("sparse-array-gap", "/items/3", "last", ["first", "second", None, "last"]),
    ]:
        history = seeded_history({"items": ["first", "second"]})
        history.append(
            activity(
                [
                    {
                        "version": "1.0",
                        "updateDataModel": {
                            "surfaceId": SURFACE_ID,
                            "path": path,
                            "value": value,
                        },
                    }
                ]
            )
        )
        cases.append((label, history, {"express_source": source({"items": target})}))
    cleared = seeded_history({"title": "Ready"})
    cleared.append(
        activity(
            [
                {
                    "version": "1.0",
                    "updateDataModel": {
                        "surfaceId": SURFACE_ID,
                        "value": None,
                    },
                }
            ]
        )
    )
    cases.append(
        (
            "omitted-path-root-clear",
            cleared,
            {"express_source": source({"title": "Ready"})},
        )
    )
    scaffold = [
        {
            "version": "1.0",
            "updateComponents": {
                "surfaceId": SURFACE_ID,
                "components": [
                    {
                        "id": "root",
                        "component": "Column",
                        "children": ["section_a", "section_b"],
                    },
                    {
                        "id": "section_a",
                        "component": "Card",
                        "child": "section_a_content",
                    },
                    {"id": "section_a_content", "component": "Text", "text": "Loading"},
                    {"id": "section_b", "component": "Text", "text": "Keep sibling"},
                ],
            },
        },
        {
            "version": "1.0",
            "updateDataModel": {
                "surfaceId": SURFACE_ID,
                "value": {"section_a": "Earlier", "section_b": {"keep": True}},
            },
        },
    ]
    fragment = {
        "section_id": "section_a",
        "express_source": source({"summary": "Ready"}),
    }
    cases.extend(
        [
            (
                "section-type-replacement",
                [activity(scaffold)],
                {
                    "section_id": "section_a",
                    "express_source": fragment["express_source"],
                },
            ),
            (
                "section-empty-object",
                [activity(scaffold)],
                {"section_id": "section_a", "express_source": source({})},
            ),
            (
                "final-review-fragment",
                [activity(scaffold)],
                {"allowed_section_ids": ["section_a"], "section_fragments": [fragment]},
            ),
            (
                "final-review-no-op",
                [activity(scaffold)],
                {"allowed_section_ids": ["section_a"], "section_fragments": []},
            ),
            (
                "reject-whole-page-review",
                [activity(scaffold)],
                {"allowed_section_ids": [], "express_source": source({})},
            ),
            (
                "reject-disallowed-section",
                [activity(scaffold)],
                {"allowed_section_ids": [], "section_fragments": [fragment]},
            ),
            (
                "reject-duplicate-section",
                [activity(scaffold)],
                {
                    "allowed_section_ids": ["section_a"],
                    "section_fragments": [fragment, fragment],
                },
            ),
            (
                "reject-invalid-express",
                basic,
                {"express_source": "<a2ui>root = Unknown()</a2ui>"},
            ),
        ]
    )
    return cases


def catalog_compatibility() -> dict[str, Any]:
    """Probe a generic hyphenated property without importing a product catalog."""
    raw = deepcopy(CATALOG)
    text = raw["components"]["Text"]
    text["properties"]["aria-label"] = {"type": "string"}
    text["required"].append("aria-label")
    outcomes: dict[str, Any] = {}
    try:
        InMemoryCatalogProvider(raw, protocol_version=ProtocolVersion.V1_0).load()
        outcomes["original_catalog"] = {"accepted": True}
    except Exception as error:
        outcomes["original_catalog"] = {"accepted": False, "feedback": str(error)}
    aliased = deepcopy(raw)
    text = aliased["components"]["Text"]
    text["properties"]["ariaLabel"] = text["properties"].pop("aria-label")
    text["required"] = [
        "ariaLabel" if key == "aria-label" else key for key in text["required"]
    ]
    catalog = InMemoryCatalogProvider(
        aliased, protocol_version=ProtocolVersion.V1_0
    ).load()
    outcomes["aliased_catalog"] = {"accepted": True}
    state = RendererState([catalog])
    state.apply(
        [
            {
                "version": "1.0",
                "createSurface": {
                    "surfaceId": SURFACE_ID,
                    "catalogId": CATALOG["catalogId"],
                },
            }
        ]
    )
    try:
        state.apply(
            [
                {
                    "version": "1.0",
                    "updateComponents": {
                        "surfaceId": SURFACE_ID,
                        "components": [
                            {
                                "id": "root",
                                "component": "Text",
                                "text": "Synthetic",
                                "aria-label": "Example",
                            }
                        ],
                    },
                }
            ]
        )
        outcomes["original_wire_property"] = {"accepted": True}
    except Exception as error:
        outcomes["original_wire_property"] = {"accepted": False, "feedback": str(error)}
    return outcomes


def compare_replay() -> dict[str, Any]:
    """Expose complete traces as well as a small comparable outcome per case."""
    results = []
    for name, history, arguments in scenarios():
        reference = run_workflow(history, **arguments)
        sdk = run_workflow(history, engine="sdk", **arguments)
        matches = (reference["accepted"], reference["operations"]) == (
            sdk["accepted"],
            sdk["operations"],
        )
        results.append(
            {"case": name, "matches": matches, "reference": reference, "sdk": sdk}
        )
    return {
        "versions": {name: version(name) for name in ["a2ui-agent-sdk", "a2ui-core"]},
        "surface_setup": "assume-unknown"
        if "assume_unknown_surfaces" in inspect.signature(RendererState).parameters
        else "local-shell",
        "cases": results,
        "catalog_compatibility": catalog_compatibility(),
    }


def inspection_value(value: Any) -> Any:
    """Keep sparse slots visible in traces instead of serializing them as null."""
    if isinstance(value, Enum):
        return {"sparse_slot": True}
    raise TypeError(f"Unexpected trace value: {type(value).__name__}")


def main() -> None:
    """Print machine-readable traces or a side-by-side replay summary."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--json",
        action="store_true",
        help="Print complete stage, snapshot, patch, and publication traces.",
    )
    arguments = parser.parse_args()
    logging.disable(logging.CRITICAL)
    report = compare_replay()
    if arguments.json:
        print(json.dumps(report, default=inspection_value))
        return
    print(report["versions"], "surface setup:", report["surface_setup"])
    print(f"{'Case':30} {'Reference':12} {'SDK':12} Match")
    for case in report["cases"]:
        values = [
            str(len(case[engine]["operations"]))
            if case[engine]["accepted"]
            else "rejected"
            for engine in ["reference", "sdk"]
        ]
        print(f"{case['case']:30} {values[0]:12} {values[1]:12} {case['matches']}")


if __name__ == "__main__":
    main()
