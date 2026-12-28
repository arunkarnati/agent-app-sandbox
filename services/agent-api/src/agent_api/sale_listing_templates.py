"""Configure reusable A2UI templates for the synthetic sale-listing probe."""

from importlib.resources import files

from listing_data.artifacts import SALE_LISTING_FIELDS

from agent_api.a2ui_compiler import (
    SANDBOX_A2UI_CATALOG_ID,
    compile_express_source,
)
from agent_api.a2ui_template_service import (
    A2UITemplateService,
    A2UITemplateServiceConfig,
    ArtifactSource,
    TemplateData,
    TemplateRender,
    TemplateSourceGenerator,
)

SALE_LISTING_TEMPLATE_KEY = "sale-listing-card"
SALE_LISTING_TEMPLATE_DESCRIPTION = "Compact sale-listing detail card"
SALE_LISTING_DEFAULT_SELECTION_KEY = "sale-listing-card"
AUTHORED_SALE_LISTING_TEMPLATE_ID = "authored-sale-listing"
AUTHORED_SALE_LISTING_COMPACT_TEMPLATE_ID = "authored-sale-listing-compact"
AUTHORED_SALE_LISTING_SOURCE_FILE = "authored_sale_listing.a2ui"
AUTHORED_SALE_LISTING_COMPACT_SOURCE_FILE = "authored_sale_listing_compact.a2ui"
AUTHORED_TEMPLATE_SOURCE_FILES = (
    (AUTHORED_SALE_LISTING_TEMPLATE_ID, AUTHORED_SALE_LISTING_SOURCE_FILE),
    (
        AUTHORED_SALE_LISTING_COMPACT_TEMPLATE_ID,
        AUTHORED_SALE_LISTING_COMPACT_SOURCE_FILE,
    ),
)
AUTHORED_SALE_LISTING_LABEL = "Backend-authored template"
GENERATED_SALE_LISTING_LABEL = "Model-generated template"
SOURCE_LABEL_FIELD = "template_source"


class SaleListingTemplateAdapter:
    """Bind the reusable A2UI service to the synthetic listing contract."""

    def __init__(self, template_service: A2UITemplateService | None = None) -> None:
        self._template_service = template_service or A2UITemplateService(
            A2UITemplateServiceConfig(
                catalog_id=SANDBOX_A2UI_CATALOG_ID,
                protocol_version="1.0",
                template_version="3.0.0",
            ),
            compiler=compile_express_source,
        )

    async def prepare_generated(
        self,
        *,
        template_key: str,
        template_description: str,
        surface_id: str,
        data: TemplateData,
        generate_source: TemplateSourceGenerator,
        artifact_source: ArtifactSource | None = None,
    ) -> TemplateRender:
        """Generate or reuse a listing structure, then hydrate selected values."""
        return await self._template_service.prepare_generated_template(
            template_key=template_key,
            template_description=template_description,
            default_selection_key=SALE_LISTING_DEFAULT_SELECTION_KEY,
            surface_id=surface_id,
            data=data,
            generate_source=generate_source,
            source_label_field=SOURCE_LABEL_FIELD,
            source_label=GENERATED_SALE_LISTING_LABEL,
            artifact_source=artifact_source,
        )

    async def prepare_authored(
        self,
        *,
        surface_id: str,
        data: TemplateData,
        artifact_source: ArtifactSource | None = None,
    ) -> TemplateRender:
        """Compile the maintained listing layout on a miss and hydrate its data."""
        return await self._template_service.prepare_authored_template(
            template_id=AUTHORED_SALE_LISTING_TEMPLATE_ID,
            default_selection_key=SALE_LISTING_DEFAULT_SELECTION_KEY,
            surface_id=surface_id,
            required_data_fields=SALE_LISTING_FIELDS,
            data=data,
            load_source=_load_authored_sale_listing_source,
            source_label_field=SOURCE_LABEL_FIELD,
            source_label=AUTHORED_SALE_LISTING_LABEL,
            artifact_source=artifact_source,
        )

    def inventory(self) -> list[dict[str, object]]:
        """Return cache metadata for the inspector's debug endpoint."""
        return self._template_service.inventory()

    def authored_source_inventory(self) -> list[dict[str, str]]:
        """Return packaged authored sources for the inspector."""
        return [
            {
                "template_id": template_id,
                "source_type": "authored",
                "express_source": _load_authored_source(source_file),
            }
            for template_id, source_file in AUTHORED_TEMPLATE_SOURCE_FILES
        ]


def _load_authored_sale_listing_source() -> str:
    """Read the packaged sale-listing Express source."""
    return _load_authored_source(AUTHORED_SALE_LISTING_SOURCE_FILE)


def _load_authored_source(filename: str) -> str:
    """Read a packaged authored Express source."""
    return (
        files("agent_api").joinpath("templates", filename).read_text(encoding="utf-8")
    )
