"""Domain records and errors shared by saved-template boundaries."""

from dataclasses import dataclass
from typing import Any, Protocol


class SavedTemplateError(ValueError):
    """A saved-template request or persisted template is invalid."""


class SavedTemplateNotFoundError(SavedTemplateError):
    """The requested saved template does not exist."""


class SavedTemplateNameConflictError(SavedTemplateError):
    """A template with the requested name already exists."""


@dataclass(frozen=True)
class SavedTemplate:
    template_id: str
    name: str
    protocol_version: str
    catalog_id: str
    surface_id: str
    express_source: str
    required_data_paths: list[str]
    created_at: str

    def public_dict(self) -> dict[str, Any]:
        return {
            "template_id": self.template_id,
            "name": self.name,
            "protocol_version": self.protocol_version,
            "catalog_id": self.catalog_id,
            "required_data_paths": self.required_data_paths,
            "created_at": self.created_at,
        }


class SavedTemplateStore(Protocol):
    """Persistence operations required by the saved-template service."""

    def list_all(self) -> list[SavedTemplate]: ...

    def get(self, template_id: str) -> SavedTemplate | None: ...

    def insert(self, template: SavedTemplate) -> None: ...
