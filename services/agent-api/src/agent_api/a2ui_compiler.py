"""Shared setup for compiling generic A2UI Express examples."""

from functools import lru_cache
from typing import Any

from a2ui.catalog_transformers import ComponentPruningTransformer
from a2ui.core.basic_catalog import BasicCatalog
from a2ui.core.schema import ProtocolVersion
from a2ui.inference_formats import to_message_dicts
from a2ui.inference_formats.express import ExpressDecompiler, ExpressFormat
from a2ui.parser import A2uiPart
from a2ui.processor import CatalogConfig
from a2ui.processor.catalog_providers import InMemoryCatalogProvider

from agent_api.a2ui_activities import split_progressive_updates

SANDBOX_A2UI_SURFACE_ID = "synthetic-summary"
DEVELOPER_TOOLS_SURFACE_ID = "developer-tools-preview"
SANDBOX_A2UI_CATALOG_ID = (
    "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json"
)

_EXPRESS_CATALOG = CatalogConfig(
    BasicCatalog(ProtocolVersion.V1_0),
    transformers=[ComponentPruningTransformer(["Card", "Column", "Text"])],
).transformed_catalog


@lru_cache(maxsize=32)
def _express_format_for_surface(
    surface_id: str,
    allowed_messages: tuple[str, ...] | None = None,
) -> ExpressFormat:
    return ExpressFormat(
        [_EXPRESS_CATALOG],
        allowed_messages=allowed_messages,
        surface_id=surface_id,
        version="1.0",
    )


def compile_express_block(
    express_source: str,
    surface_id: str,
) -> list[dict[str, Any]]:
    """Compile one Express block directly to the SDK's requested operations.

    Unlike ``parse_response``, the compiler preserves update scopes and leaves
    validation against prior surface history to the caller.
    """
    return to_message_dicts(
        _express_format_for_surface(surface_id).create_parser().compile(express_source)
    )


def express_prompt_for_surface(
    surface_id: str,
    allowed_messages: tuple[str, ...],
) -> str:
    """Generate catalog-aware Express instructions with the SDK prompt generator."""
    return _express_format_for_surface(
        surface_id,
        allowed_messages,
    ).prompt_generator.generate()


def compile_express_source(
    express_source: str,
    surface_id: str = SANDBOX_A2UI_SURFACE_ID,
    catalog_schema: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """Compile one complete Express block against the selected v1.0 catalog."""
    if catalog_schema is None:
        express_format = _express_format_for_surface(surface_id)
    else:
        catalog = InMemoryCatalogProvider(
            catalog_schema,
            protocol_version=ProtocolVersion.V1_0,
        ).load()
        express_format = ExpressFormat([catalog], surface_id=surface_id, version="1.0")

    parts = express_format.create_parser().parse_response(express_source)
    return [
        message
        for part in parts
        if isinstance(part, A2uiPart)
        for message in to_message_dicts(part.a2ui)
    ]


def decompile_surface_structure(operations: list[dict[str, Any]]) -> str:
    """Convert v1.0 surface structure to Express without hydration data."""
    if not operations or any(
        not isinstance(operation, dict) or operation.get("version") != "1.0"
        for operation in operations
    ):
        raise ValueError("Saved-surface decompilation supports only A2UI v1.0.")

    scaffold = split_progressive_updates(operations).scaffold
    if not scaffold:
        raise ValueError("The A2UI output does not contain reusable surface structure.")

    source = ExpressDecompiler([_EXPRESS_CATALOG], version="1.0").decompile(scaffold)
    if not source:
        raise ValueError("The A2UI surface could not be represented as Express source.")

    return f"<a2ui>\n{source}\n</a2ui>"
