"""Compile, cache, and hydrate reusable A2UI Express structures."""

import asyncio
import hashlib
import json
import re
from copy import deepcopy
from dataclasses import dataclass
from typing import Any, Awaitable, Callable, Literal, NamedTuple

from agent_api.a2ui_activities import split_progressive_updates

TemplateSourceType = Literal["authored", "generated"]
TemplateData = dict[str, str]
ArtifactSource = dict[str, str | bool]
TemplateSourceGenerator = Callable[[str, tuple[str, ...], str | None], Awaitable[str]]
TemplateSourceLoader = Callable[[], str]
TemplateCompiler = Callable[[str, str], list[dict[str, Any]]]

_FIELD_NAME_PATTERN = re.compile(r"^[a-z][a-z0-9_]{0,63}$")
_TEMPLATE_KEY_PATTERN = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")


class TemplateCacheKey(NamedTuple):
    """Versioned identity for a reusable structure, independent of record data."""

    template_id: str
    catalog_id: str
    protocol_version: str
    template_version: str
    default_selection_key: str
    surface_id: str


@dataclass(frozen=True)
class A2UITemplateServiceConfig:
    catalog_id: str
    protocol_version: str
    template_version: str
    max_generation_attempts: int = 2

    def __post_init__(self) -> None:
        if self.max_generation_attempts < 1:
            raise ValueError("max_generation_attempts must be at least one.")


@dataclass(frozen=True)
class CachedTemplate:
    cache_key: TemplateCacheKey
    source_type: TemplateSourceType
    express_source: str
    scaffold_operations: tuple[dict[str, Any], ...]
    component_ids: tuple[str, ...]
    required_data_paths: tuple[str, ...]


@dataclass(frozen=True)
class TemplateRender:
    scaffold_operations: list[dict[str, Any]]
    hydration_operations: list[dict[str, Any]]
    complete_operations: list[dict[str, Any]]
    express_source: str | None
    cache_report: dict[str, Any]


class A2UITemplateService:
    """Own template compilation and cache state, without transport assumptions."""

    def __init__(
        self,
        config: A2UITemplateServiceConfig,
        compiler: TemplateCompiler,
    ) -> None:
        self._config = config
        self._compiler = compiler
        self._templates: dict[TemplateCacheKey, CachedTemplate] = {}
        self._cache_hits: dict[TemplateCacheKey, int] = {}
        self._cache_misses: dict[TemplateCacheKey, int] = {}
        self._compiler_invocations: dict[TemplateCacheKey, int] = {}
        self._designer_invocations: dict[TemplateCacheKey, int] = {}
        self._generation_locks: dict[TemplateCacheKey, asyncio.Lock] = {}

    def generated_cache_key(
        self,
        template_key: str,
        template_description: str,
        required_data_paths: tuple[str, ...],
        default_selection_key: str,
        surface_id: str,
    ) -> TemplateCacheKey:
        template_key = _validate_template_key(template_key)
        template_description = _validate_template_description(template_description)
        signature = json.dumps(
            {
                "description": template_description.casefold(),
                "required_data_paths": required_data_paths,
            },
            ensure_ascii=True,
            sort_keys=True,
            separators=(",", ":"),
        )
        digest = hashlib.sha256(signature.encode("utf-8")).hexdigest()[:16]
        return self._cache_key(
            f"generated-{template_key}-{digest}", default_selection_key, surface_id
        )

    def authored_cache_key(
        self,
        template_id: str,
        default_selection_key: str,
        surface_id: str,
    ) -> TemplateCacheKey:
        return self._cache_key(template_id, default_selection_key, surface_id)

    def _cache_key(
        self,
        template_id: str,
        default_selection_key: str,
        surface_id: str,
    ) -> TemplateCacheKey:
        if not template_id.strip():
            raise ValueError("template_id must not be empty.")
        if not default_selection_key.strip():
            raise ValueError("default_selection_key must not be empty.")
        if not surface_id.strip():
            raise ValueError("surface_id must not be empty.")

        return TemplateCacheKey(
            template_id=template_id,
            catalog_id=self._config.catalog_id,
            protocol_version=self._config.protocol_version,
            template_version=self._config.template_version,
            default_selection_key=default_selection_key,
            surface_id=surface_id,
        )

    async def prepare_generated_template(
        self,
        *,
        template_key: str,
        template_description: str,
        default_selection_key: str,
        surface_id: str,
        data: TemplateData,
        generate_source: TemplateSourceGenerator,
        source_label_field: str | None = None,
        source_label: str | None = None,
        artifact_source: ArtifactSource | None = None,
    ) -> TemplateRender:
        """Generate on a cache miss, then hydrate the caller's current data."""
        template_key = _validate_template_key(template_key)
        template_description = _validate_template_description(template_description)
        data = _validate_template_data(data)
        source_label_field = _validate_source_label_contract(
            data, source_label_field, source_label
        )
        required_data_paths = _data_paths(data, source_label_field)
        cache_key = self.generated_cache_key(
            template_key,
            template_description,
            required_data_paths,
            default_selection_key,
            surface_id,
        )

        async def load_source(feedback: str | None) -> str:
            return await generate_source(
                template_description,
                required_data_paths,
                feedback,
            )

        return await self._prepare_template(
            cache_key=cache_key,
            source_type="generated",
            required_data_paths=required_data_paths,
            surface_id=surface_id,
            data=data,
            source_label_field=source_label_field,
            source_label=source_label,
            load_source=load_source,
            artifact_source=artifact_source,
        )

    async def prepare_authored_template(
        self,
        *,
        template_id: str,
        default_selection_key: str,
        surface_id: str,
        required_data_fields: tuple[str, ...],
        data: TemplateData,
        load_source: TemplateSourceLoader,
        source_label_field: str | None = None,
        source_label: str | None = None,
        artifact_source: ArtifactSource | None = None,
    ) -> TemplateRender:
        """Compile maintained source on a cache miss, then hydrate current data."""
        data = _validate_template_data(data)
        source_label_field = _validate_source_label_contract(
            data, source_label_field, source_label
        )
        missing_fields = set(required_data_fields) - data.keys()
        if missing_fields:
            raise ValueError(
                "The authored template requires fields: "
                f"{', '.join(sorted(missing_fields))}."
            )

        required_data_paths = tuple(f"/{field}" for field in required_data_fields)
        if source_label_field is not None:
            required_data_paths = (*required_data_paths, f"/{source_label_field}")
        cache_key = self.authored_cache_key(
            template_id, default_selection_key, surface_id
        )

        async def load_authored_source(_feedback: str | None) -> str:
            return load_source()

        return await self._prepare_template(
            cache_key=cache_key,
            source_type="authored",
            required_data_paths=required_data_paths,
            surface_id=surface_id,
            data=data,
            source_label_field=source_label_field,
            source_label=source_label,
            load_source=load_authored_source,
            artifact_source=artifact_source,
        )

    async def _prepare_template(
        self,
        *,
        cache_key: TemplateCacheKey,
        source_type: TemplateSourceType,
        required_data_paths: tuple[str, ...],
        surface_id: str,
        data: TemplateData,
        source_label_field: str | None,
        source_label: str | None,
        load_source: Callable[[str | None], Awaitable[str]],
        artifact_source: ArtifactSource | None,
    ) -> TemplateRender:
        cached_template, cache_hit = await self._get_or_create_template(
            cache_key,
            source_type,
            required_data_paths,
            load_source,
            surface_id,
        )
        hydration_data = dict(data)
        if source_label_field is not None and source_label is not None:
            hydration_data[source_label_field] = source_label
        hydration_operation = {
            "version": self._config.protocol_version,
            "updateDataModel": {
                "surfaceId": surface_id,
                "path": "/",
                "value": hydration_data,
            },
        }
        # Replay the cached structure so a newly loaded renderer can initialize.
        scaffold_operations = deepcopy(cached_template.scaffold_operations)
        complete_operations = [*scaffold_operations, hydration_operation]

        return TemplateRender(
            scaffold_operations=scaffold_operations,
            hydration_operations=[hydration_operation],
            complete_operations=complete_operations,
            express_source=cached_template.express_source,
            cache_report={
                "template_structure": {
                    "status": "reused" if cache_hit else "compiled and cached",
                    "cache_key": cached_template.cache_key._asdict(),
                    "component_ids": list(cached_template.component_ids),
                    "required_data_paths": list(cached_template.required_data_paths),
                    "operations": deepcopy(scaffold_operations),
                },
                "template_id": cache_key.template_id,
                "source_type": cached_template.source_type,
                "compiler_invocations": self._compiler_invocations.get(cache_key, 0),
                "designer_invocations": self._designer_invocations.get(cache_key, 0),
                "cache_hits": self._cache_hits.get(cache_key, 0),
                "cache_misses": self._cache_misses.get(cache_key, 0),
                "cached_entity_data": False,
                "fresh_hydration": {
                    "data": hydration_data,
                    "operation": hydration_operation,
                },
                "source_artifact": artifact_source,
            },
        )

    async def _get_or_create_template(
        self,
        cache_key: TemplateCacheKey,
        source_type: TemplateSourceType,
        required_data_paths: tuple[str, ...],
        load_source: Callable[[str | None], Awaitable[str]],
        surface_id: str,
    ) -> tuple[CachedTemplate, bool]:
        cached_template = self._templates.get(cache_key)
        if cached_template is not None:
            self._cache_hits[cache_key] = self._cache_hits.get(cache_key, 0) + 1
            return cached_template, True

        # Serialize first compilation so concurrent misses share one scaffold.
        lock = self._generation_locks.setdefault(cache_key, asyncio.Lock())
        async with lock:
            cached_template = self._templates.get(cache_key)
            if cached_template is not None:
                self._cache_hits[cache_key] = self._cache_hits.get(cache_key, 0) + 1
                return cached_template, True

            self._cache_misses[cache_key] = self._cache_misses.get(cache_key, 0) + 1
            attempts = (
                self._config.max_generation_attempts
                if source_type == "generated"
                else 1
            )
            feedback: str | None = None
            for attempt in range(attempts):
                if source_type == "generated":
                    self._designer_invocations[cache_key] = (
                        self._designer_invocations.get(cache_key, 0) + 1
                    )

                express_source = await load_source(feedback)
                self._compiler_invocations[cache_key] = (
                    self._compiler_invocations.get(cache_key, 0) + 1
                )
                try:
                    cached_template = self._compile_template(
                        cache_key,
                        source_type,
                        express_source,
                        required_data_paths,
                        surface_id,
                    )
                except Exception as error:
                    if attempt + 1 == attempts:
                        raise
                    feedback = str(error)
                    continue

                self._templates[cache_key] = cached_template
                return cached_template, False

            raise RuntimeError("Template generation ended without a result.")

    def _compile_template(
        self,
        cache_key: TemplateCacheKey,
        source_type: TemplateSourceType,
        express_source: str,
        required_data_paths: tuple[str, ...],
        surface_id: str,
    ) -> CachedTemplate:
        compiled_operations = self._compiler(express_source, surface_id)
        updates = split_progressive_updates(compiled_operations)
        if not updates.scaffold:
            raise ValueError("The template source must contain reusable structure.")
        if updates.hydration:
            raise ValueError(
                "The template source must contain only reusable structure and "
                "bindings; provide record values through hydration data."
            )

        missing_data_paths = set(required_data_paths) - _get_data_paths(
            updates.scaffold
        )
        if missing_data_paths:
            missing_paths = ", ".join(sorted(missing_data_paths))
            raise ValueError(
                f"The template is missing required data paths: {missing_paths}."
            )

        return CachedTemplate(
            cache_key=cache_key,
            source_type=source_type,
            express_source=express_source,
            scaffold_operations=tuple(updates.scaffold),
            component_ids=tuple(_get_component_ids(updates.scaffold)),
            required_data_paths=required_data_paths,
        )

    def inventory(self) -> list[dict[str, Any]]:
        """Return cached metadata without source text or hydrated record data."""
        return [
            {
                "template_id": template.cache_key.template_id,
                "source_type": template.source_type,
                "cache_key": template.cache_key._asdict(),
                "component_ids": list(template.component_ids),
                "required_data_paths": list(template.required_data_paths),
                "source_available": bool(template.express_source),
                "cache_hits": self._cache_hits.get(template.cache_key, 0),
                "cache_misses": self._cache_misses.get(template.cache_key, 0),
                "compiler_invocations": self._compiler_invocations.get(
                    template.cache_key, 0
                ),
                "designer_invocations": self._designer_invocations.get(
                    template.cache_key, 0
                ),
            }
            for template in sorted(
                self._templates.values(),
                key=lambda cached: cached.cache_key.template_id,
            )
        ]


def _validate_template_key(template_key: str) -> str:
    normalized = template_key.strip().lower()
    if not _TEMPLATE_KEY_PATTERN.fullmatch(normalized):
        raise ValueError(
            "template_key must be a short lowercase name containing only "
            "letters, numbers, hyphens, or underscores."
        )

    # Normalize separators so snake_case and kebab-case share one cache entry.
    return re.sub(r"[-_]+", "-", normalized)


def _validate_template_description(description: str) -> str:
    normalized = " ".join(description.split())
    if not normalized:
        raise ValueError("template_description must not be empty.")
    if len(normalized) > 500:
        raise ValueError("template_description must be 500 characters or fewer.")

    return normalized


def _validate_template_data(data: TemplateData) -> TemplateData:
    if not data:
        raise ValueError("data must contain at least one string field.")

    normalized: TemplateData = {}
    for key, value in data.items():
        if not isinstance(key, str) or not _FIELD_NAME_PATTERN.fullmatch(key):
            raise ValueError(
                f"Data field {key!r} must be a lowercase identifier using "
                "letters, numbers, or underscores."
            )
        if not isinstance(value, str):
            raise ValueError(f"Data field {key!r} must contain a string value.")
        normalized[key] = value

    return normalized


def _validate_source_label_contract(
    data: TemplateData,
    source_label_field: str | None,
    source_label: str | None,
) -> str | None:
    if source_label_field is None:
        if source_label is not None:
            raise ValueError("source_label_field is required with source_label.")
        return None

    if not _FIELD_NAME_PATTERN.fullmatch(source_label_field):
        raise ValueError("source_label_field must be a lowercase data-field name.")
    if source_label_field in data:
        raise ValueError(f"{source_label_field!r} is reserved for template metadata.")
    if not source_label:
        raise ValueError("source_label is required with source_label_field.")

    return source_label_field


def _data_paths(
    data: TemplateData,
    source_label_field: str | None,
) -> tuple[str, ...]:
    fields = sorted(data)
    if source_label_field is not None:
        fields.append(source_label_field)

    return tuple(f"/{field}" for field in fields)


def _get_component_ids(operations: list[dict[str, Any]]) -> list[str]:
    component_ids: list[str] = []
    for operation in operations:
        surface_update = operation.get("createSurface") or operation.get(
            "updateComponents"
        )
        if not isinstance(surface_update, dict):
            continue
        for component in surface_update.get("components", []):
            if isinstance(component, dict) and isinstance(component.get("id"), str):
                component_ids.append(component["id"])

    return component_ids


def _get_data_paths(value: Any) -> set[str]:
    if isinstance(value, dict):
        paths = {value["@path"]} if isinstance(value.get("@path"), str) else set()
        for child in value.values():
            paths.update(_get_data_paths(child))
        return paths

    if isinstance(value, list):
        return {path for child in value for path in _get_data_paths(child)}

    return set()
