"""Validation helpers for A2UI v1.0 snapshots."""

from typing import Any

from a2ui.core.basic_catalog import BasicCatalog
from a2ui.core.exceptions import A2uiError
from a2ui.core.schema import ProtocolVersion
from a2ui.processor.catalog_providers import InMemoryCatalogProvider
from a2ui.utils import RendererState


def validate_a2ui_snapshot(
    operations: list[Any],
    catalog_schema: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Validate a v1.0 snapshot against BasicCatalog or a supplied catalog."""
    if not operations:
        return {
            "valid": False,
            "errors": [{"path": "operations", "message": "Snapshot is empty."}],
            "warnings": [],
            "surface_ids": [],
        }

    unsupported_versions = [
        {
            "path": f"operations.{index}.version",
            "message": "Expected A2UI protocol version 1.0.",
        }
        for index, operation in enumerate(operations)
        if not isinstance(operation, dict) or operation.get("version") != "1.0"
    ]
    if unsupported_versions:
        return {
            "valid": False,
            "errors": unsupported_versions,
            "warnings": [],
            "surface_ids": [],
        }

    try:
        catalog = (
            InMemoryCatalogProvider(
                catalog_schema,
                protocol_version=ProtocolVersion.V1_0,
            ).load()
            if catalog_schema is not None
            else BasicCatalog(ProtocolVersion.V1_0)
        )
        state = RendererState([catalog])
        surface_ids = state.apply(operations)
        state.check_topology(surface_ids)
    except A2uiError as error:
        details = error.details
        errors = (
            [{"path": detail.path, "message": detail.message} for detail in details]
            if details
            else [{"path": error.path or "operations", "message": str(error)}]
        )
        return {
            "valid": False,
            "errors": errors,
            "warnings": [],
            "surface_ids": [],
        }

    errors: list[dict[str, str]] = []
    warnings: list[dict[str, str]] = []
    for surface_id in surface_ids:
        surface = state.get_surface(surface_id)
        if surface is None:
            continue
        for component in surface.components_model.values:
            for path in _find_data_paths(component.properties):
                binding_path = f"surfaces.{surface_id}.components.{component.id}"
                try:
                    has_value = surface.data_model.has_path(path)
                except A2uiError as error:
                    errors.append({"path": binding_path, "message": str(error)})
                    continue
                if not has_value:
                    warnings.append(
                        {
                            "path": binding_path,
                            "message": f"Data binding '{path}' has no value in the surface data model.",
                        }
                    )

    return {
        "valid": not errors,
        "errors": errors,
        "warnings": warnings,
        "surface_ids": surface_ids,
    }


def _find_data_paths(value: Any) -> list[str]:
    if isinstance(value, dict):
        paths = [value["@path"]] if isinstance(value.get("@path"), str) else []
        for child in value.values():
            paths.extend(_find_data_paths(child))
        return paths

    if isinstance(value, list):
        return [path for child in value for path in _find_data_paths(child)]
    return []
