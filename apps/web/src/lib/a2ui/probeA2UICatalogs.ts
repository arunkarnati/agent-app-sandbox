import { basicCatalogV1 } from "@copilotkit/a2ui-renderer";
import { customCatalogProbeCatalog } from "./customCatalogProbeCatalog";
import { directAgUiBackendCatalog } from "./directAgUiBackendCatalog";
import { a2uiUpdateAdapterProbeCatalog } from "./updateAdapterProbeCatalog";

type CatalogLike = {
  id: string;
  protocolVersion: string;
  toJson: () => unknown;
};

type ProbeCatalogOverride = {
  catalog: CatalogLike;
  description: string;
  rendererSource?: {
    href: string;
    label: string;
  };
};

const probeCatalogOverrides = {
  "a2ui-custom-catalog": {
    catalog: customCatalogProbeCatalog,
    description: "Synthetic Label catalog defined by this probe.",
    rendererSource: {
      href: "https://github.com/arunkarnati/agent-stack-sandbox/blob/main/apps/web/src/lib/a2ui/customCatalogProbeCatalog.tsx",
      label: "customCatalogProbeCatalog.tsx",
    },
  },
  "a2ui-express-update-adapter": {
    catalog: a2uiUpdateAdapterProbeCatalog,
    description: "Synthetic Label catalog used by the incremental update renderer.",
    rendererSource: {
      href: "https://github.com/arunkarnati/agent-stack-sandbox/blob/main/apps/web/src/lib/a2ui/updateAdapterProbeCatalog.tsx",
      label: "updateAdapterProbeCatalog.tsx",
    },
  },
  "direct-ag-ui-backend": {
    catalog: directAgUiBackendCatalog,
    description:
      "BasicCatalog plus the backend page scaffold, layout, loading, and heading components.",
    rendererSource: {
      href: "https://github.com/arunkarnati/agent-stack-sandbox/blob/main/apps/web/src/lib/a2ui/directAgUiBackendCatalog.tsx",
      label: "directAgUiBackendCatalog.tsx",
    },
  },
} satisfies Record<string, ProbeCatalogOverride>;

export function getProbeA2UICatalog(probeId: string): ProbeCatalogOverride {
  const override = probeCatalogOverrides[probeId as keyof typeof probeCatalogOverrides];
  if (override) return override;

  return {
    catalog: basicCatalogV1,
    description: "Shared BasicCatalog configured by the app renderer.",
  } satisfies ProbeCatalogOverride;
}
