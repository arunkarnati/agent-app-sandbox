"""Load and validate the shared synthetic sale-listing artifact."""

import json
from dataclasses import dataclass
from functools import lru_cache
from importlib.resources import files
from typing import Any

SALE_LISTINGS_ARTIFACT_ID = "sample-sale-listings-v1"
SALE_LISTING_FIELDS = (
    "title",
    "price",
    "location",
    "property_type",
    "property_details",
    "description",
    "highlights",
    "status",
)


@dataclass(frozen=True)
class SaleListingArtifact:
    artifact_id: str
    artifact_type: str
    source: str
    record_id: str
    synthetic: bool
    data: dict[str, str]

    def source_metadata(self) -> dict[str, str | bool]:
        return {
            "artifact_id": self.artifact_id,
            "artifact_type": self.artifact_type,
            "source": self.source,
            "record_id": self.record_id,
            "synthetic": self.synthetic,
        }


@dataclass(frozen=True)
class SaleListingSummary:
    record_id: str
    title: str


def list_sale_listing_summaries(artifact_id: str) -> list[SaleListingSummary]:
    """Return validated listing IDs and titles from an allowlisted artifact."""
    if artifact_id != SALE_LISTINGS_ARTIFACT_ID:
        raise ValueError(f"Unknown sale-listing artifact: {artifact_id!r}.")

    records = _load_sale_listings_payload()["records"]
    summaries = []
    for record_id in sorted(records):
        listing = load_sale_listing_artifact(artifact_id, record_id)
        summaries.append(
            SaleListingSummary(record_id=record_id, title=listing.data["title"])
        )

    return summaries


def load_sale_listing_artifact(
    artifact_id: str,
    record_id: str,
) -> SaleListingArtifact:
    """Load one allowlisted record and reject malformed or non-synthetic data."""
    if artifact_id != SALE_LISTINGS_ARTIFACT_ID:
        raise ValueError(f"Unknown sale-listing artifact: {artifact_id!r}.")

    payload = _load_sale_listings_payload()
    records = payload["records"]
    record = records.get(record_id)
    if record is None:
        raise ValueError(
            f"Sale-listing record {record_id!r} was not found in {artifact_id!r}."
        )

    if (
        not isinstance(record, dict)
        or set(record) != set(SALE_LISTING_FIELDS)
        or not all(isinstance(value, str) for value in record.values())
    ):
        raise ValueError(f"Sale-listing record {record_id!r} is invalid.")

    return SaleListingArtifact(
        artifact_id=artifact_id,
        artifact_type=payload["artifact_type"],
        source=payload["source"],
        record_id=record_id,
        synthetic=True,
        data={field: record[field] for field in SALE_LISTING_FIELDS},
    )


@lru_cache(maxsize=1)
def _load_sale_listings_payload() -> dict[str, Any]:
    """Read and validate the packaged collection once per process."""
    artifact_path = files("listing_data").joinpath(
        "artifacts", "sample_sale_listings.json"
    )
    payload: Any = json.loads(artifact_path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise ValueError("The sale-listing artifact must contain a JSON object.")

    artifact_type = payload.get("artifact_type")
    source = payload.get("source")
    if (
        payload.get("artifact_id") != SALE_LISTINGS_ARTIFACT_ID
        or artifact_type != "sale_listing_collection"
        or source != "backend-fixture"
        or payload.get("synthetic") is not True
    ):
        raise ValueError("The sale-listing artifact metadata is invalid.")

    records = payload.get("records")
    if not isinstance(records, dict) or not all(
        isinstance(key, str) and isinstance(value, dict)
        for key, value in records.items()
    ):
        raise ValueError(
            "The sale-listing artifact must contain records keyed by record ID."
        )

    return payload
