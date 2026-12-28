import { createCatalog } from "@copilotkit/a2ui-renderer";
import { z } from "zod";

export const A2UI_CUSTOM_CATALOG_PROBE_ID =
  "https://example.test/a2ui/catalogs/labels/v1";

const customCatalogProbeDefinitions = {
  Label: {
    description: "Display one text label with an optional accessible name.",
    props: z.object({
      text: z.string(),
      ariaLabel: z.string().optional(),
    }),
  },
};

export const customCatalogProbeCatalog = createCatalog(
  customCatalogProbeDefinitions,
  {
    Label: ({ props }) => <span aria-label={props.ariaLabel}>{props.text}</span>,
  },
  {
    catalogId: A2UI_CUSTOM_CATALOG_PROBE_ID,
    protocolVersion: "1.0",
  },
);
