"""MCP tools for reading the synthetic sale-listing artifact."""

from typing import TypedDict

from listing_data.artifacts import (
    SALE_LISTINGS_ARTIFACT_ID,
    list_sale_listing_summaries,
    load_sale_listing_artifact,
)
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError


class SaleListingSummaryOutput(TypedDict):
    """A record ID and title safe for populating a listing selector."""

    record_id: str
    title: str


class SaleListingIndexOutput(TypedDict):
    """Available listing choices from the synthetic artifact."""

    artifact_id: str
    records: list[SaleListingSummaryOutput]


class SaleListingRecordOutput(TypedDict):
    """A validated synthetic sale-listing record and its provenance."""

    artifact_id: str
    artifact_type: str
    source: str
    record_id: str
    synthetic: bool
    data: dict[str, str]


def register_listing_tools(server: MCPServer) -> None:
    """Register the read-only listing capability on an MCP server."""

    @server.tool()
    def list_sample_sale_listings() -> SaleListingIndexOutput:
        """List synthetic sale listings by record ID and title."""
        summaries = list_sale_listing_summaries(SALE_LISTINGS_ARTIFACT_ID)
        return {
            "artifact_id": SALE_LISTINGS_ARTIFACT_ID,
            "records": [
                {"record_id": item.record_id, "title": item.title} for item in summaries
            ],
        }

    @server.tool()
    def get_sample_sale_listing(record_id: str) -> SaleListingRecordOutput:
        """Return one validated synthetic sale listing by record ID."""
        try:
            listing = load_sale_listing_artifact(
                SALE_LISTINGS_ARTIFACT_ID,
                record_id,
            )
        except ValueError as error:
            raise ToolError(str(error)) from error

        return {
            **listing.source_metadata(),
            "data": listing.data,
        }
