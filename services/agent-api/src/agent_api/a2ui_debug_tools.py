from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from agent_api.a2ui_compiler import (
    DEVELOPER_TOOLS_SURFACE_ID,
    compile_express_source,
    decompile_surface_structure,
)
from agent_api.a2ui_snapshot_validator import validate_a2ui_snapshot

router = APIRouter()


class CompileExpressToolRequest(BaseModel):
    express_source: str
    sample_data: dict[str, Any]
    catalog_schema: dict[str, Any] | None = None


class A2UISnapshotToolRequest(BaseModel):
    operations: list[Any]
    catalog_schema: dict[str, Any] | None = None


@router.post("/debug/tools/compile-express")
async def compile_express_tool(
    request: CompileExpressToolRequest,
) -> dict[str, object]:
    try:
        operations = compile_express_source(
            request.express_source,
            DEVELOPER_TOOLS_SURFACE_ID,
            catalog_schema=request.catalog_schema,
        )
    except Exception as error:
        raise HTTPException(
            status_code=422,
            detail=f"A2UI Express compilation failed: {error}",
        ) from error

    create_surface = next(
        (
            operation.get("createSurface")
            for operation in operations
            if isinstance(operation.get("createSurface"), dict)
        ),
        None,
    )
    if create_surface is None:
        raise HTTPException(
            status_code=422,
            detail="The Express source did not produce an A2UI surface.",
        )

    compiled_data = create_surface.get("dataModel")
    data_model = compiled_data if isinstance(compiled_data, dict) else {}
    create_surface["dataModel"] = {**data_model, **request.sample_data}
    return {
        "surface_id": DEVELOPER_TOOLS_SURFACE_ID,
        "operations": operations,
    }


@router.post("/debug/tools/validate-snapshot")
async def validate_snapshot_tool(
    request: A2UISnapshotToolRequest,
) -> dict[str, Any]:
    return validate_a2ui_snapshot(request.operations, request.catalog_schema)


@router.post("/debug/tools/decompile-snapshot")
async def decompile_snapshot_tool(
    request: A2UISnapshotToolRequest,
) -> dict[str, str]:
    try:
        express_source = decompile_surface_structure(request.operations)
    except (TypeError, ValueError) as error:
        raise HTTPException(
            status_code=422,
            detail=f"A2UI snapshot could not be converted to Express: {error}",
        ) from error

    return {"express_source": express_source}
