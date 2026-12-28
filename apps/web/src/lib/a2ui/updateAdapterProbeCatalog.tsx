import { createCatalog } from "@copilotkit/a2ui-renderer";
import { z } from "zod";

export const A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID =
  "https://example.test/a2ui/catalogs/update-adapter/v1";
export const A2UI_UPDATE_ADAPTER_PROBE_SURFACE_ID = "main-surface-id";

const definitions = {
  Label: {
    description: "Display one synthetic text label with an optional accessible name.",
    props: z.object({
      text: z.union([z.string(), z.object({ "@path": z.string() }).strict()]),
      ariaLabel: z.string().optional(),
    }),
  },
};

export const a2uiUpdateAdapterProbeCatalog = createCatalog(
  definitions,
  {
    Label: ({ props }) => (
      <span aria-label={props.ariaLabel}>
        {typeof props.text === "string" ? props.text : "Unresolved data binding"}
      </span>
    ),
  },
  {
    catalogId: A2UI_UPDATE_ADAPTER_PROBE_CATALOG_ID,
    protocolVersion: "1.0",
  },
);
