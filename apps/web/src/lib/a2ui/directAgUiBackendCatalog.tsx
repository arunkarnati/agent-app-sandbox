import { createCatalog } from "@copilotkit/a2ui-renderer";
import { z } from "zod";

import { DIRECT_AG_UI_BACKEND_A2UI_CONFIG } from "@/lib/a2ui/directAgUiBackendConfig";

const childIds = z.array(z.string());
const textValue = z.union([z.string(), z.object({ "@path": z.string() }).strict()]);
const gapClasses = {
  "0": "gap-0",
  "1": "gap-1",
  "2": "gap-2",
  "3": "gap-3",
  "4": "gap-4",
  "6": "gap-6",
  "8": "gap-8",
  "12": "gap-12",
} as const;

export const directAgUiBackendCatalogDefinitions = {
  VStack1Up: {
    description:
      "Vertical page section container used by the backend scaffold. Use for a single column of child component IDs.",
    props: z.object({
      children: childIds,
      className: z.string().optional(),
    }),
  },
  VStack: {
    description:
      "Vertical layout of child component IDs. Use as the root for a simple page.",
    props: z.object({
      children: childIds,
      gap: z.enum(["0", "1", "2", "3", "4", "6", "8", "12"]).optional(),
      className: z.string().optional(),
    }),
  },
  Loading: {
    description: "Temporary content placeholder while a section is being filled.",
    props: z.object({ label: textValue }),
  },
  Heading: {
    description:
      "Text heading with a required level and either literal or data-bound text.",
    props: z.object({
      level: z.enum(["1", "2", "3", "4", "5", "6"]),
      text: textValue.optional(),
      children: childIds.optional(),
      className: z.string().optional(),
    }),
  },
};

function getText(value: string | { "@path": string } | undefined) {
  if (typeof value === "string") return value;
  if (value === undefined) return "";
  return value["@path"];
}

export const directAgUiBackendCatalog = createCatalog(
  directAgUiBackendCatalogDefinitions,
  {
    VStack1Up: ({ props, children }) => (
      <div className={props.className}>
        {props.children.map((childId) => (
          <div key={childId}>{children(childId)}</div>
        ))}
      </div>
    ),
    VStack: ({ props, children }) => (
      <div
        className={["flex", "flex-col", gapClasses[props.gap ?? "0"], props.className]
          .filter(Boolean)
          .join(" ")}
      >
        {props.children.map((childId) => (
          <div key={childId}>{children(childId)}</div>
        ))}
      </div>
    ),
    Loading: ({ props }) => (
      <div role="status" className="animate-pulse text-sm text-slate-500">
        {getText(props.label)}
      </div>
    ),
    Heading: ({ props, children }) => {
      const content = props.children?.map((childId) => (
        <span key={childId}>{children(childId)}</span>
      ));
      const text = content ?? getText(props.text);
      const className = props.className;

      switch (props.level) {
        case "1":
          return <h1 className={className}>{text}</h1>;
        case "2":
          return <h2 className={className}>{text}</h2>;
        case "3":
          return <h3 className={className}>{text}</h3>;
        case "4":
          return <h4 className={className}>{text}</h4>;
        case "5":
          return <h5 className={className}>{text}</h5>;
        case "6":
          return <h6 className={className}>{text}</h6>;
      }
    },
  },
  {
    catalogId: DIRECT_AG_UI_BACKEND_A2UI_CONFIG.catalogId,
    includeBasicCatalog: true,
    protocolVersion: "1.0",
  },
);
