import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { SANDBOX_A2UI_CATALOG_ID } from "@/lib/a2ui/surfaceConfig";
import { stringifySnapshot } from "@/lib/a2ui/snapshotOperations";

// The inspector needs a synchronous client-side starter. The playground loads
// selectable fixtures separately through the server-side fixture reader.
export const STARTER_SNAPSHOT: A2UIOperation[] = [
  {
    version: "1.0",
    createSurface: {
      surfaceId: "developer-tool-starter",
      catalogId: SANDBOX_A2UI_CATALOG_ID,
      components: [
        { id: "root", component: "Card", child: "content" },
        {
          id: "content",
          component: "Column",
          children: ["title", "summary", "status"],
        },
        { id: "title", component: "Text", text: { "@path": "/title" } },
        { id: "summary", component: "Text", text: { "@path": "/summary" } },
        {
          id: "status",
          component: "Text",
          text: { "@path": "/status" },
          variant: "caption",
        },
      ],
      dataModel: {
        title: "Cedar Workspace",
        summary: "Synthetic data rendered from a v1.0 snapshot.",
        status: "Sample",
      },
    },
  },
];

export const DEFAULT_SNAPSHOT_JSON = stringifySnapshot(STARTER_SNAPSHOT);
