"""Reconstruct an A2UI target and emit incremental updates for its changes."""

from copy import deepcopy
from dataclasses import dataclass, field
from enum import Enum
from typing import Any


class _Missing(Enum):
    """Preserve sparse-slot identity when state is copied."""

    SLOT = 0


_MISSING = _Missing.SLOT


@dataclass
class SurfaceState:
    """Component and data state reconstructed from ordered A2UI operations."""

    components: dict[str, dict[str, Any]] = field(default_factory=dict)
    data_model: Any = field(default_factory=dict)


def state_from_operations(operations: list[dict[str, Any]]) -> SurfaceState:
    """Replay update operations into an in-memory surface state."""
    state = SurfaceState()
    for operation in operations:
        if "updateComponents" in operation:
            update = operation["updateComponents"]
            for component in update.get("components", []):
                component_id = component.get("id")
                if isinstance(component_id, str):
                    state.components[component_id] = deepcopy(component)
        elif "updateDataModel" in operation:
            update = operation["updateDataModel"]
            state.data_model = apply_data_update(
                state.data_model, update.get("path", "/"), update["value"]
            )
    return state


def state_from_snapshot(snapshot: list[dict[str, Any]]) -> SurfaceState:
    """Read the complete component/data target from a compiled snapshot."""
    state = SurfaceState()
    found_surface = False
    for operation in snapshot:
        create_surface = operation.get("createSurface")
        if isinstance(create_surface, dict):
            if found_surface:
                raise ValueError("Expected one createSurface in the target snapshot.")
            found_surface = True
            for component in create_surface.get("components", []):
                component_id = component.get("id")
                if not isinstance(component_id, str):
                    raise ValueError("Snapshot components must have string IDs.")
                state.components[component_id] = deepcopy(component)
            data_model = create_surface.get("dataModel", {})
            if not isinstance(data_model, dict):
                raise ValueError("Snapshot dataModel must be an object.")
            state.data_model = deepcopy(data_model)
        elif "updateComponents" in operation:
            update = operation["updateComponents"]
            for component in update.get("components", []):
                component_id = component.get("id")
                if isinstance(component_id, str):
                    state.components[component_id] = deepcopy(component)
        elif "updateDataModel" in operation:
            update = operation["updateDataModel"]
            state.data_model = apply_data_update(
                state.data_model, update.get("path", "/"), update["value"]
            )

    if not found_surface:
        raise ValueError("Expected createSurface in the target snapshot.")
    if "root" not in state.components:
        raise ValueError("The target snapshot must contain a root component.")
    return state


def diff_surface_states(
    current: SurfaceState,
    target: SurfaceState,
    surface_id: str,
) -> list[dict[str, Any]]:
    """Return component upserts and data-path updates needed to reach target."""
    operations: list[dict[str, Any]] = []
    changed_components = [
        deepcopy(component)
        for component_id, component in target.components.items()
        if not json_equal(current.components.get(component_id), component)
    ]
    if changed_components:
        operations.append(
            {
                "version": "1.0",
                "updateComponents": {
                    "surfaceId": surface_id,
                    "components": changed_components,
                },
            }
        )

    for path, value in diff_data_models(current.data_model, target.data_model):
        operations.append(
            {
                "version": "1.0",
                "updateDataModel": {
                    "surfaceId": surface_id,
                    "path": path,
                    "value": value,
                },
            }
        )
    return operations


def apply_data_update(data_model: Any, path: str, value: Any) -> Any:
    """Apply renderer-style replacement/deletion without collapsing sparse slots."""
    parts = [_unescape_pointer(part) for part in path.split("/") if part]
    if any(part in {"__proto__", "constructor", "prototype"} for part in parts):
        raise ValueError("Forbidden data path.")
    if not parts:
        return {} if value is None else deepcopy(value)

    parent = data_model
    for index, part in enumerate(parts[:-1]):
        child = _child(parent, part)
        if child is _MISSING or child is None:
            if value is None:
                return data_model
            next_part = parts[index + 1]
            child = [] if _is_index(next_part) else {}
            if isinstance(child, list):
                _array_index(next_part)
            _write_child(parent, part, child)
        parent = child
    _write_child(parent, parts[-1], _MISSING if value is None else deepcopy(value))
    return data_model


def _is_index(value: str) -> bool:
    return value == "0" or (
        value.isascii() and value.isdecimal() and not value.startswith("0")
    )


def _array_index(value: str) -> int:
    if not _is_index(value) or int(value) > 10_000:
        raise ValueError("Invalid array index.")
    return int(value)


def _child(parent: Any, key: str) -> Any:
    if isinstance(parent, dict):
        return parent.get(key, _MISSING)
    if isinstance(parent, list) and _is_index(key) and int(key) < len(parent):
        return parent[int(key)]
    return _MISSING


def _write_child(parent: Any, key: str, value: Any) -> None:
    if value is _MISSING and _child(parent, key) is _MISSING:
        return
    if isinstance(parent, dict):
        if value is _MISSING:
            parent.pop(key, None)
        else:
            parent[key] = value
    elif isinstance(parent, list):
        index = _array_index(key)
        parent.extend([_MISSING] * max(0, index + 1 - len(parent)))
        parent[index] = value
    else:
        raise ValueError("Cannot write through a primitive value.")


def json_equal(left: Any, right: Any) -> bool:
    """Compare JSON while preserving boolean/number and hole/null distinctions."""
    if isinstance(left, bool) or isinstance(right, bool):
        return left is right
    if isinstance(left, dict) and isinstance(right, dict):
        return left.keys() == right.keys() and all(
            json_equal(value, right[key]) for key, value in left.items()
        )
    if isinstance(left, list) and isinstance(right, list):
        return len(left) == len(right) and all(
            json_equal(a, b) for a, b in zip(left, right, strict=True)
        )
    return left == right


def diff_data_models(
    current: Any,
    target: Any,
    path: str = "",
) -> list[tuple[str, Any]]:
    """Find changed JSON paths; removed values use the protocol's null deletion."""
    if isinstance(current, dict) and isinstance(target, dict):
        changes: list[tuple[str, Any]] = []
        for key, value in target.items():
            child_path = f"{path}/{_escape_pointer(key)}"
            if key not in current:
                changes.append((child_path, deepcopy(value)))
            else:
                changes.extend(diff_data_models(current[key], value, child_path))
        for key in current:
            if key not in target:
                changes.append((f"{path}/{_escape_pointer(key)}", None))
        return changes

    if not json_equal(current, target):
        return [(path or "/", deepcopy(target))]
    return []


def _escape_pointer(value: str) -> str:
    return value.replace("~", "~0").replace("/", "~1")


def _unescape_pointer(value: str) -> str:
    return value.replace("~1", "/").replace("~0", "~")


def _component_id(section_id: str, local_id: str, slot_id: str) -> str:
    if local_id == "root":
        return slot_id
    if local_id == "heading":
        return f"{section_id}_heading"
    return f"{section_id}_fragment_{local_id}"


def _remap_binding(value: Any, section_id: str) -> Any:
    if isinstance(value, list):
        return [_remap_binding(item, section_id) for item in value]
    if not isinstance(value, dict):
        return deepcopy(value)
    if isinstance(value.get("@path"), str):
        path = value["@path"]
        suffix = path if path.startswith("/") else f"/{path}"
        return {"@path": f"/{section_id}{suffix}"}
    return {key: _remap_binding(item, section_id) for key, item in value.items()}


def _remap_fragment_component(
    component: dict[str, Any], section_id: str, slot_id: str
) -> dict[str, Any]:
    remapped = _remap_binding(component, section_id)
    remapped["id"] = _component_id(section_id, component["id"], slot_id)
    if isinstance(component.get("child"), str):
        remapped["child"] = _component_id(section_id, component["child"], slot_id)
    if isinstance(component.get("children"), list):
        remapped["children"] = [
            _component_id(section_id, child, slot_id)
            if isinstance(child, str)
            else child
            for child in component["children"]
        ]
    return remapped


def section_surface_patch(
    section_id: str,
    snapshot: list[dict[str, Any]],
    current_state: SurfaceState,
    surface_id: str,
) -> list[dict[str, Any]]:
    """Attach a compiled fragment under its scaffold wrapper and scope its data."""
    target_state = state_from_snapshot(snapshot)
    if "root" not in target_state.components:
        raise ValueError("The section fragment must define a local root component.")
    wrapper = current_state.components.get(section_id)
    if not isinstance(wrapper, dict) or section_id == "root":
        raise ValueError("A fragment requires an existing non-root wrapper.")
    children = wrapper.get("children")
    slots = children if isinstance(children, list) else [wrapper.get("child")]
    if len(slots) != 1 or not isinstance(slots[0], str):
        raise ValueError("The section must have one content slot.")
    slot_id = slots[0]
    if slot_id not in current_state.components:
        raise ValueError("The section content slot is missing.")

    components = [
        _remap_fragment_component(component, section_id, slot_id)
        for component in target_state.components.values()
    ]
    operations: list[dict[str, Any]] = [
        {
            "version": "1.0",
            "updateComponents": {
                "surfaceId": surface_id,
                "components": components,
            },
        }
    ]
    if not isinstance(current_state.data_model, dict):
        raise ValueError("Section fills require an object data model.")
    for path, value in diff_data_models(
        current_state.data_model.get(section_id, {}),
        target_state.data_model,
        f"/{section_id}",
    ):
        operations.append(
            {
                "version": "1.0",
                "updateDataModel": {
                    "surfaceId": surface_id,
                    "path": path,
                    "value": value,
                },
            }
        )
    return operations
