"""FastAPI routes and request models for saved A2UI templates."""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from agent_api.saved_template_models import (
    SavedTemplateError,
    SavedTemplateNameConflictError,
    SavedTemplateNotFoundError,
)
from agent_api.saved_templates import (
    SavedTemplateService,
)


class CreateSavedTemplateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    a2ui_operations: list[dict[str, Any]]


class RenderSavedTemplateRequest(BaseModel):
    template_id: str = Field(min_length=1)
    hydration_data: dict[str, Any]


def _raise_http_error(error: SavedTemplateError) -> None:
    if isinstance(error, SavedTemplateNotFoundError):
        status = 404
    elif isinstance(error, SavedTemplateNameConflictError):
        status = 409
    else:
        status = 400
    raise HTTPException(status_code=status, detail=str(error)) from error


def create_saved_template_router(
    service: SavedTemplateService, *, seed_examples: bool = False
) -> APIRouter:
    """Bind the saved-template service to the backend HTTP contract."""
    router = APIRouter(prefix="/saved-templates", tags=["saved-templates"])

    @router.get("")
    def list_saved_templates() -> dict[str, Any]:
        try:
            if seed_examples:
                service.ensure_example_templates()
            templates = service.list_templates()
        except SavedTemplateError as error:
            _raise_http_error(error)

        return {"templates": [template.public_dict() for template in templates]}

    @router.post("")
    def create_saved_template(
        request: CreateSavedTemplateRequest,
    ) -> dict[str, Any]:
        try:
            template = service.save(request.name, request.a2ui_operations)
        except SavedTemplateError as error:
            _raise_http_error(error)

        return {"template": template.public_dict()}

    @router.post("/render")
    def render_saved_template(
        request: RenderSavedTemplateRequest,
    ) -> dict[str, Any]:
        try:
            return service.render(request.template_id, request.hydration_data)
        except SavedTemplateError as error:
            _raise_http_error(error)

    return router
