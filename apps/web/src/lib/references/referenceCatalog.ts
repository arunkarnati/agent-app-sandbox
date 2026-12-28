import { REFERENCE_DOCUMENT_CATALOG } from "@/lib/markdown/documentCatalog";

export const REFERENCE_PURPOSE_CATALOG = {
  directory:
    "Browse protocol specifications, app behavior references, and project guides for understanding the sandbox's spaces, APIs, browser state, and runtime behavior.",
  protocols:
    "Inspect synthetic AG-UI, A2UI, MCP, and SSE examples; compare sample messages with versioned schemas and step through demonstration event streams. The examples are local reference data, not live protocol connections.",
  "browser-storage":
    "See which app features persist browser state, the storage key and purpose for each item, and whether it lasts across browser sessions or only within the current tab session.",
} as const;

export const REFERENCE_CATALOG = [
  {
    id: "protocols",
    category: "reference",
    title: "Protocol Explorer",
    href: "/references/protocols",
    description: REFERENCE_PURPOSE_CATALOG.protocols,
  },
  {
    id: "browser-storage",
    category: "reference",
    title: "Browser storage",
    href: "/references/browser-storage",
    description: REFERENCE_PURPOSE_CATALOG["browser-storage"],
  },
  ...REFERENCE_DOCUMENT_CATALOG.map(({ sourcePath, title, description }) => ({
    id: sourcePath,
    category: "guide" as const,
    title,
    href: `/${sourcePath}`,
    description,
  })),
] as const;
