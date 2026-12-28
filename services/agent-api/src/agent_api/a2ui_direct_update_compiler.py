"""Compile targeted Express updates against SDK-replayed A2UI history."""

from copy import deepcopy
from dataclasses import dataclass
from importlib.metadata import version
from typing import Any

from a2ui.core.basic_catalog import BasicCatalog
from a2ui.core.schema import ProtocolVersion
from a2ui.core.validation.payload_validator import ValidationConfig
from a2ui.inference_formats import to_message_dicts
from a2ui.inference_formats.express import ExpressFormat
from a2ui.parser import A2uiPart
from a2ui.utils import RendererState
from pydantic_ai import ModelRetry

from agent_api.a2ui_compiler import SANDBOX_A2UI_CATALOG_ID


@dataclass(frozen=True)
class DirectUpdateCompilation:
    """SDK-compiled operations and the validated resulting renderer state."""

    operations: list[dict[str, Any]]
    state: RendererState
    validation: dict[str, Any]


def renderer_state_from_operations(
    operations: list[dict[str, Any]], surface_id: str
) -> RendererState:
    """Replay accepted operations onto an SDK renderer state for one surface."""
    state = RendererState([BasicCatalog(ProtocolVersion.V1_0)])
    shell = {
        "version": "1.0",
        "createSurface": {
            "surfaceId": surface_id,
            "catalogId": SANDBOX_A2UI_CATALOG_ID,
        },
    }
    state.apply([shell])

    for operation in operations:
        state.commit([deepcopy(operation)])
    return state


def compile_direct_updates(
    express_source: str,
    prior_operations: list[dict[str, Any]],
    surface_id: str,
) -> DirectUpdateCompilation:
    """Compile `surface(update=true)` Express into validated A2UI updates."""
    try:
        state = renderer_state_from_operations(prior_operations, surface_id)
        catalog = BasicCatalog(ProtocolVersion.V1_0)
        express_format = ExpressFormat([catalog], surface_id=surface_id, version="1.0")
        source_parser = express_format.create_parser()
        proposed_operations = to_message_dicts(source_parser.compile(express_source))
        _require_direct_updates(proposed_operations, surface_id)

        parser = express_format.create_parser()
        parts = parser.parse_response(express_source, state=state)
        operations = [
            message
            for part in parts
            if isinstance(part, A2uiPart)
            for message in to_message_dicts(part.a2ui)
        ]
        if not operations:
            raise ValueError("Express produced no A2UI updates.")

        _require_direct_updates(operations, surface_id)
        validated_state = renderer_state_from_operations(
            [*prior_operations, *operations], surface_id
        )
        _validate_changed_component_topology(validated_state, operations, surface_id)
    except ModelRetry:
        raise
    except Exception as error:
        raise ModelRetry(
            f"Direct-update Express for {surface_id!r} failed SDK compilation or "
            f"renderer validation. Correct the source and retry: {error}"
        ) from error

    return DirectUpdateCompilation(
        operations=operations,
        state=validated_state,
        validation={
            "valid": True,
            "surface_ids": list(validated_state.surface_ids),
            "sdk_version": version("a2ui-agent-sdk"),
        },
    )


def renderer_state_snapshot(state: RendererState, surface_id: str) -> dict[str, Any]:
    """Return a JSON-friendly view of SDK state for probe inspection."""
    surface = state.get_surface(surface_id)
    if surface is None:
        return {"components": [], "data_model": {}}

    components = [
        {
            "id": component.id,
            "component": component.type,
            **deepcopy(component.properties),
        }
        for component in surface.components_model.components_map.values()
    ]
    return {
        "components": components,
        "data_model": deepcopy(surface.data_model.get("/")),
    }


def _require_direct_updates(operations: list[dict[str, Any]], surface_id: str) -> None:
    for operation in operations:
        if set(operation) not in (
            {"version", "updateComponents"},
            {"version", "updateDataModel"},
        ):
            raise ValueError(
                "The browser owns this surface. Express may emit only "
                "updateComponents or updateDataModel."
            )
        if operation.get("version") != "1.0":
            raise ValueError("Express updates must use A2UI version 1.0.")

        payload = operation.get("updateComponents") or operation.get("updateDataModel")
        if not isinstance(payload, dict) or payload.get("surfaceId") != surface_id:
            raise ValueError(
                f"Express must update the existing {surface_id!r} surface."
            )


def _validate_changed_component_topology(
    state: RendererState, operations: list[dict[str, Any]], surface_id: str
) -> None:
    changed_ids = {
        component["id"]
        for operation in operations
        for component in operation.get("updateComponents", {}).get("components", [])
        if isinstance(component, dict) and isinstance(component.get("id"), str)
    }
    if not changed_ids:
        return

    surface = state.get_surface(surface_id)
    if surface is None:
        raise ValueError(f"Renderer state has no {surface_id!r} surface.")

    topology = surface.components_model
    config = ValidationConfig(allow_orphan_components=True)
    topology.validate_topology(config)
    reachable_ids = topology.detect_cycles(config)
    unreachable_ids = changed_ids - reachable_ids
    if unreachable_ids:
        component_id = sorted(unreachable_ids)[0]
        raise ValueError(
            f"Updated component {component_id!r} is not reachable from the page root."
        )
