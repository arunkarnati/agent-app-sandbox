"""Application service for saving and hydrating A2UI template structure."""

import re
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from agent_api.a2ui_activities import split_progressive_updates
from agent_api.a2ui_compiler import (
    compile_express_source,
    decompile_surface_structure,
)
from agent_api.saved_template_examples import SAVED_TEMPLATE_EXAMPLES
from agent_api.saved_template_models import (
    SavedTemplate,
    SavedTemplateError,
    SavedTemplateNameConflictError,
    SavedTemplateNotFoundError,
    SavedTemplateStore,
)

_SUPPORTED_PROTOCOL_VERSION = "1.0"
_SUPPORTED_CATALOG_ID = (
    "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json"
)
_SURFACE_ID_PATTERN = re.compile(r'^surface\("([^"\\]+)"\)\s*$', re.MULTILINE)


def _bound_data_paths(value: Any) -> set[str]:
    paths: set[str] = set()

    def visit(item: Any) -> None:
        if isinstance(item, dict):
            path = item.get("@path")
            if isinstance(path, str) and path.startswith("/"):
                paths.add(path)
            for child in item.values():
                visit(child)
        elif isinstance(item, list):
            for child in item:
                visit(child)

    visit(value)
    return paths


def _value_at_pointer(data: Any, pointer: str) -> Any:
    value = data
    for raw_segment in pointer.lstrip("/").split("/"):
        segment = raw_segment.replace("~1", "/").replace("~0", "~")
        if isinstance(value, dict) and segment in value:
            value = value[segment]
        elif isinstance(value, list) and segment.isdigit():
            index = int(segment)
            if index >= len(value):
                raise SavedTemplateError(f"Hydration data is missing {pointer!r}.")
            value = value[index]
        else:
            raise SavedTemplateError(f"Hydration data is missing {pointer!r}.")
    return value


class SavedTemplateService:
    """Own protocol validation, structure conversion, and hydration policy."""

    def __init__(self, store: SavedTemplateStore) -> None:
        self._store = store

    def list_templates(self) -> list[SavedTemplate]:
        templates = self._store.list_all()
        for template in templates:
            self._validate_template_protocol(template)

        return templates

    def ensure_example_templates(self) -> None:
        """Seed missing synthetic starter templates without overwriting user data."""
        existing_names = {
            template.name.casefold() for template in self._store.list_all()
        }
        for example in SAVED_TEMPLATE_EXAMPLES:
            normalized_name = example.name.casefold()
            if normalized_name in existing_names:
                continue

            operations = compile_express_source(
                example.express_source, example.surface_id
            )
            try:
                self.save(example.name, operations)
            except SavedTemplateNameConflictError:
                # A concurrent list request may have inserted the same example.
                pass
            existing_names.add(normalized_name)

    def save(self, name: str, operations: list[dict[str, Any]]) -> SavedTemplate:
        normalized_name = name.strip()
        if not normalized_name:
            raise SavedTemplateError("Template name must not be empty.")
        if len(normalized_name) > 100:
            raise SavedTemplateError("Template name must be at most 100 characters.")
        if not operations or any(not isinstance(item, dict) for item in operations):
            raise SavedTemplateError("Provide a non-empty A2UI operation list.")

        for operation in operations:
            protocol_version = operation.get("version")
            if protocol_version != _SUPPORTED_PROTOCOL_VERSION:
                raise SavedTemplateError(
                    f"Unsupported A2UI protocol version {protocol_version!r}; "
                    "saved-template persistence supports only A2UI v1.0."
                )

        protocol_version = _SUPPORTED_PROTOCOL_VERSION
        catalog_id = _SUPPORTED_CATALOG_ID

        surface_id = self._validate_surface_operations(operations, catalog_id)
        scaffold = split_progressive_updates(operations).scaffold
        try:
            express_source = decompile_surface_structure(scaffold)
        except ValueError as error:
            raise SavedTemplateError(str(error)) from error
        surface_match = _SURFACE_ID_PATTERN.search(express_source)
        if not surface_match or surface_match.group(1) != surface_id:
            raise SavedTemplateError(
                "Compiled Express source does not match the surface ID."
            )

        template = SavedTemplate(
            template_id=str(uuid4()),
            name=normalized_name,
            protocol_version=protocol_version,
            catalog_id=catalog_id,
            surface_id=surface_id,
            express_source=express_source,
            required_data_paths=sorted(_bound_data_paths(scaffold)),
            created_at=datetime.now(UTC).isoformat(),
        )
        self._store.insert(template)
        return template

    def render(
        self, template_id: str, hydration_data: dict[str, Any]
    ) -> dict[str, Any]:
        template = self._store.get(template_id)
        if template is None:
            raise SavedTemplateNotFoundError(f"Unknown saved template {template_id!r}.")
        self._validate_template_protocol(template)

        for path in template.required_data_paths:
            _value_at_pointer(hydration_data, path)

        operations = compile_express_source(
            template.express_source, template.surface_id
        )
        if not operations:
            raise SavedTemplateError(
                "The saved template compiled to no A2UI operations."
            )

        hydrated_operation = {
            "version": template.protocol_version,
            "updateDataModel": {
                "surfaceId": template.surface_id,
                "path": "/",
                "value": hydration_data,
            },
        }
        return {
            "template": template.public_dict(),
            "a2ui_operations": [*operations, hydrated_operation],
        }

    @staticmethod
    def _validate_template_protocol(template: SavedTemplate) -> None:
        if (
            template.protocol_version != _SUPPORTED_PROTOCOL_VERSION
            or template.catalog_id != _SUPPORTED_CATALOG_ID
        ):
            raise SavedTemplateError(
                f"Saved template {template.name!r} uses an unsupported protocol or "
                "catalog. Saved-template persistence supports only A2UI v1.0."
            )

    @staticmethod
    def _validate_surface_operations(
        operations: list[dict[str, Any]], catalog_id: str
    ) -> str:
        surface_id: str | None = None
        create_count = 0
        valid_operation_names = {"createSurface", "updateComponents", "updateDataModel"}

        for operation in operations:
            operation_names = set(operation) - {"version"}
            if len(operation_names) != 1:
                raise SavedTemplateError(
                    "Each operation must contain exactly one A2UI operation."
                )
            operation_name = operation_names.pop()
            if operation_name not in valid_operation_names:
                raise SavedTemplateError(
                    f"Unsupported A2UI operation {operation_name!r}."
                )

            payload = operation[operation_name]
            if not isinstance(payload, dict):
                raise SavedTemplateError(
                    f"A2UI operation {operation_name!r} must be an object."
                )
            operation_surface_id = payload.get("surfaceId")
            if not isinstance(operation_surface_id, str) or not operation_surface_id:
                raise SavedTemplateError(
                    f"A2UI operation {operation_name!r} is missing its surface ID."
                )
            if surface_id is None:
                surface_id = operation_surface_id
            elif surface_id != operation_surface_id:
                raise SavedTemplateError(
                    "Every operation must target the same A2UI surface."
                )

            if operation_name == "createSurface":
                create_count += 1
                if payload.get("catalogId") != catalog_id:
                    raise SavedTemplateError(
                        "Surface creation must use its protocol's basic catalog."
                    )

        if create_count != 1 or surface_id is None:
            raise SavedTemplateError("Surface must have exactly one create operation.")
        return surface_id
