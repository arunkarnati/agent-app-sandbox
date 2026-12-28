"""Synthetic Express-to-update adapter probe."""

import json
from dataclasses import dataclass
from typing import Any
from uuid import uuid4

from pydantic_ai import Agent, ModelRetry, RunContext

from agent_api.a2ui_activities import A2UISurfaceActivity
from agent_api.a2ui_compiler import compile_express_source
from agent_api.a2ui_snapshot_validator import validate_a2ui_snapshot
from agent_api.agent_catalog import AgentName

A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID = (
    "https://example.test/a2ui/catalogs/update-adapter/v1"
)
A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID = "main-surface-id"
A2UI_UPDATE_ADAPTER_PROBE_CATALOG_SCHEMA: dict[str, Any] = {
    "protocolVersion": "1.0",
    "catalogId": A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
    "components": {
        "Label": {
            "type": "object",
            "properties": {
                "component": {"const": "Label"},
                "text": {
                    "oneOf": [
                        {"type": "string"},
                        {
                            "type": "object",
                            "properties": {"@path": {"type": "string"}},
                            "required": ["@path"],
                            "additionalProperties": False,
                        },
                    ]
                },
                "ariaLabel": {"type": "string"},
            },
            "required": ["component", "text"],
            "unevaluatedProperties": False,
        }
    },
}

A2UI_UPDATE_ADAPTER_PROBE_INSTRUCTIONS = (
    "You are the isolated A2UI Express-to-update adapter probe agent. Use only "
    "the probe's synthetic v1.0 catalog, which contains Label(text, ariaLabel?). "
    "When asked to render, call render_express_update_adapter with one complete "
    "<a2ui> block. For a literal label, use this syntax: "
    '<a2ui>\nroot = Label("Hello", ariaLabel="Greeting")\n</a2ui>. '
    'For a bound label, use root = Label($/message, ariaLabel="Greeting") '
    'and a separate $/message = "Hello" assignment. The compiler snapshot '
    "must include both components and data for the bound form. The backend "
    "compiles the snapshot, adapts it "
    "into updateComponents and updateDataModel, validates the update-only "
    "contract, then emits those updates. The page creates its own minimal "
    "frontend-owned surface shell before rendering the activity. Keep the final "
    "answer aligned with the emitted Label values. This is a sandbox-only "
    "simulation: never claim it uses production application code, catalog data, or "
    "the production validator."
)


@dataclass(frozen=True)
class A2UIUpdateAdapterProbeDependencies:
    """Catalog configuration for the isolated adapter probe."""

    catalog_schema: dict[str, Any]


def adapt_snapshot_to_incremental_updates(
    compiled_snapshot: list[dict[str, Any]],
    catalog_id: str,
    surface_id: str = A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
) -> list[dict[str, Any]]:
    """Convert a complete v1.0 surface snapshot to incremental updates.

    Args:
        compiled_snapshot: Compiler-produced A2UI operation list.
        catalog_id: Catalog selected for this probe run.
        surface_id: Frontend-owned surface targeted by the update contract.

    Returns:
        Update-only operations containing component and optional data changes.

    Raises:
        ValueError: If the compiler output is not one complete supported snapshot.
    """
    create_operations = [
        operation
        for operation in compiled_snapshot
        if isinstance(operation, dict) and "createSurface" in operation
    ]
    if len(create_operations) != 1:
        raise ValueError("Expected exactly one createSurface snapshot.")

    updates: list[dict[str, Any]] = []
    for index, operation in enumerate(compiled_snapshot):
        if not isinstance(operation, dict) or operation.get("version") != "1.0":
            raise ValueError(f"Operation {index} must use A2UI version 1.0.")

        if "createSurface" in operation:
            if set(operation) != {"version", "createSurface"}:
                raise ValueError("createSurface must be the operation's only payload.")
            create_surface = operation["createSurface"]
            if not isinstance(create_surface, dict):
                raise ValueError("createSurface must be an object.")
            if create_surface.get("surfaceId") != surface_id:
                raise ValueError(f"Snapshot must target surface {surface_id!r}.")
            if create_surface.get("catalogId") != catalog_id:
                raise ValueError(f"Snapshot must use catalog {catalog_id!r}.")
            components = create_surface.get("components")
            if not isinstance(components, list) or not components:
                raise ValueError("createSurface must contain components.")

            updates.append(
                {
                    "version": "1.0",
                    "updateComponents": {
                        "surfaceId": surface_id,
                        "components": components,
                    },
                }
            )

            if "dataModel" in create_surface:
                data_model = create_surface["dataModel"]
                if not isinstance(data_model, dict):
                    raise ValueError("createSurface.dataModel must be an object.")
                updates.append(
                    {
                        "version": "1.0",
                        "updateDataModel": {
                            "surfaceId": surface_id,
                            "path": "/",
                            "value": data_model,
                        },
                    }
                )
            continue

        if set(operation) == {"version", "updateComponents"}:
            payload = operation["updateComponents"]
        elif set(operation) == {"version", "updateDataModel"}:
            payload = operation["updateDataModel"]
        else:
            raise ValueError(
                "Only createSurface, updateComponents, and updateDataModel "
                "are supported in the compiler snapshot."
            )

        if not isinstance(payload, dict) or payload.get("surfaceId") != surface_id:
            raise ValueError(f"Snapshot updates must target surface {surface_id!r}.")
        updates.append(operation)

    return updates


def validate_incremental_update_operations(
    operations: list[dict[str, Any]],
    catalog_schema: dict[str, Any],
    surface_id: str = A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
) -> dict[str, Any]:
    """Validate the update-only contract in the sandbox.

    The sandbox renderer-state validator replays the updates on a temporary
    frontend-owned surface. It is not the production validator.
    """
    errors: list[dict[str, str]] = []
    for index, operation in enumerate(operations):
        if not isinstance(operation, dict) or set(operation) not in (
            {"version", "updateComponents"},
            {"version", "updateDataModel"},
        ):
            errors.append(
                {
                    "path": f"/{index}",
                    "message": "Expected updateComponents or updateDataModel only.",
                }
            )
            continue

        if operation["version"] != "1.0":
            errors.append(
                {"path": f"/{index}/version", "message": "Expected version 1.0."}
            )
            continue

        key = (
            "updateComponents" if "updateComponents" in operation else "updateDataModel"
        )
        payload = operation[key]
        if not isinstance(payload, dict) or payload.get("surfaceId") != surface_id:
            errors.append(
                {
                    "path": f"/{index}/{key}/surfaceId",
                    "message": f"Expected surfaceId {surface_id!r}.",
                }
            )

    if errors:
        return {
            "contract": "sandbox-incremental-update-only",
            "valid": False,
            "errors": errors,
            "surface_ids": [],
        }

    frontend_surface_shell = {
        "version": "1.0",
        "createSurface": {
            "surfaceId": surface_id,
            "catalogId": catalog_schema["catalogId"],
        },
    }
    renderer_validation = validate_a2ui_snapshot(
        [frontend_surface_shell, *operations],
        catalog_schema,
    )
    return {
        "contract": "sandbox-incremental-update-only",
        "valid": renderer_validation["valid"],
        "errors": renderer_validation["errors"],
        "surface_ids": renderer_validation["surface_ids"],
    }


def prepare_update_adapter_trace(
    express_source: str,
    catalog_schema: dict[str, Any],
) -> dict[str, Any]:
    """Compile Express, adapt the snapshot, and validate update operations."""
    try:
        compiled_snapshot = compile_express_source(
            express_source,
            surface_id=A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
            catalog_schema=catalog_schema,
        )
    except Exception as error:
        raise ModelRetry(
            "Express compilation failed for the probe catalog. Correct the Label "
            f"source and retry: {error}"
        ) from error

    try:
        adapted_operations = adapt_snapshot_to_incremental_updates(
            compiled_snapshot,
            catalog_id=catalog_schema["catalogId"],
        )
    except ValueError as error:
        raise ModelRetry(
            f"The compiler snapshot could not be adapted: {error}"
        ) from error

    update_validation = validate_incremental_update_operations(
        adapted_operations,
        catalog_schema,
    )
    if not update_validation["valid"]:
        details = "; ".join(
            f"{error['path']}: {error['message']}"
            for error in update_validation["errors"]
        )
        raise ModelRetry(
            "The adapted updates failed the probe's update validation: "
            f"{details}. Correct the Express source and retry."
        )

    return {
        "probe": "a2ui-express-update-adapter",
        "synthetic": True,
        "catalog_id": catalog_schema["catalogId"],
        "surface_id": A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID,
        "express_source": express_source,
        "compiled_snapshot": compiled_snapshot,
        "adapted_operations": adapted_operations,
        "update_validation": update_validation,
    }


def build_a2ui_update_adapter_probe_agent(
    model: str,
) -> Agent[A2UIUpdateAdapterProbeDependencies, str]:
    """Create the isolated model agent for the Express-to-update probe."""
    agent: Agent[A2UIUpdateAdapterProbeDependencies, str] = Agent(
        model,
        name=AgentName.A2UI_UPDATE_ADAPTER_PROBE.value,
        instructions=A2UI_UPDATE_ADAPTER_PROBE_INSTRUCTIONS,
    )

    @agent.tool(retries=3)
    async def render_express_update_adapter(
        ctx: RunContext[A2UIUpdateAdapterProbeDependencies], express_source: str
    ) -> str:
        """Compile, adapt, validate, and emit a synthetic A2UI surface."""
        trace = prepare_update_adapter_trace(express_source, ctx.deps.catalog_schema)
        await ctx.emit(
            A2UISurfaceActivity(
                activity_id=str(uuid4()),
                operations=trace["adapted_operations"],
            )
        )
        return json.dumps(trace, ensure_ascii=False)

    return agent
