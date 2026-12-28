"""Request-scoped catalog configuration and validation for A2UI agent runs."""

from dataclasses import dataclass
from typing import Any

from pydantic_ai import ModelRetry

from agent_api.a2ui_compiler import (
    compile_express_source,
    decompile_surface_structure,
)
from agent_api.a2ui_snapshot_validator import validate_a2ui_snapshot

A2UI_PROBE_CATALOG_ID = "https://example.test/a2ui/catalogs/labels/v1"
A2UI_PROBE_CATALOG_SCHEMA: dict[str, Any] = {
    "protocolVersion": "1.0",
    "catalogId": A2UI_PROBE_CATALOG_ID,
    "components": {
        "Label": {
            "type": "object",
            "properties": {
                "component": {"const": "Label"},
                "text": {"type": "string"},
                "ariaLabel": {"type": "string"},
            },
            "required": ["component", "text"],
            "unevaluatedProperties": False,
        }
    },
}
A2UI_CATALOG_PROBE_INSTRUCTIONS = (
    "You are the A2UI v1.0 custom-catalog probe agent. When asked to create a "
    "surface, call render_express_surface with a complete <a2ui> block. This "
    "probe's request-scoped catalog contains exactly one component: "
    "Label(text, ariaLabel?), where text and ariaLabel are strings and "
    "ariaLabel is optional. Use Label as the root and do not use BasicCatalog "
    "components. Use only synthetic content. The tool compiles and validates "
    "the output against this catalog before streaming it. The custom catalog "
    "probe has a matching React renderer for Label. Keep the final response "
    "grounded in the emitted component and its text and ariaLabel values. "
    "Only say the surface was rendered when the tool result reports valid "
    "and the emitted surface uses Label."
)


@dataclass(frozen=True)
class A2UIAgentDependencies:
    """Request-scoped configuration for the agent's A2UI tools."""

    catalog_schema: dict[str, Any] | None = None


def decompile_a2ui_snapshot(operations: list[dict[str, Any]]) -> str:
    """Convert an A2UI v1.0 BasicCatalog snapshot into reusable Express source.

    Args:
        operations: Ordered A2UI messages for one BasicCatalog surface.

    Hydration data is omitted from the returned structure.
    """
    try:
        return decompile_surface_structure(operations)
    except Exception as error:
        raise ModelRetry(
            "The snapshot could not be converted to A2UI Express. Provide a valid "
            "A2UI v1.0 BasicCatalog snapshot; hydration data is omitted. "
            f"Details: {error}"
        ) from error


def compile_and_validate_express_source(
    express_source: str,
    surface_id: str,
    catalog_schema: dict[str, Any] | None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Compile Express and validate its operations against the active catalog."""
    try:
        operations = compile_express_source(
            express_source,
            surface_id=surface_id,
            catalog_schema=catalog_schema,
        )
    except Exception as error:
        raise ModelRetry(
            "A2UI Express compilation failed for the active catalog: "
            f"{error}. Correct the component names, properties, or source and retry."
        ) from error

    if not operations:
        raise ModelRetry(
            "No A2UI messages were compiled. Pass a complete "
            "<a2ui>...</a2ui> block containing component assignments and "
            "bound data, then call this tool again."
        )

    validation = validate_a2ui_snapshot(operations, catalog_schema)
    if not validation["valid"]:
        details = "; ".join(
            f"{error['path']}: {error['message']}" for error in validation["errors"]
        )
        raise ModelRetry(
            "The compiled A2UI snapshot failed catalog validation: "
            f"{details}. Correct the Express source and retry."
        )

    return operations, validation
