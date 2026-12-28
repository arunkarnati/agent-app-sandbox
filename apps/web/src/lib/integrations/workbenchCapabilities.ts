export const WORKBENCH_CAPABILITY_CATALOG = {
  "health-checks": {
    label: "Health checks",
    description: "Render normalized service diagnostics.",
  },
  "capability-inventory": {
    label: "Capability inventory",
    description: "Render normalized capabilities discovered from a service.",
  },
  "run-inspector": {
    label: "Run inspector",
    description: "Inspect streamed events, text output, and serialized responses.",
  },
} as const;

export type WorkbenchCapabilityId = keyof typeof WORKBENCH_CAPABILITY_CATALOG;
