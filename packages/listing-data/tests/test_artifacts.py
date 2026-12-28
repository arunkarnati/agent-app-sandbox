"""Tests for the shared synthetic sale-listing artifact contract."""

import unittest

from listing_data.artifacts import (
    load_sale_listing_artifact,
)


class SaleListingArtifactTests(unittest.TestCase):
    def test_loader_rejects_unknown_artifact_and_record(self) -> None:
        with self.assertRaisesRegex(ValueError, "Unknown sale-listing artifact"):
            load_sale_listing_artifact("untrusted/path", "LISTING-1")
        with self.assertRaisesRegex(ValueError, "was not found"):
            load_sale_listing_artifact("sample-sale-listings-v1", "LISTING-9999")


if __name__ == "__main__":
    unittest.main()
