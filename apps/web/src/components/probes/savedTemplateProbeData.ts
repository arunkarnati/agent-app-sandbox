import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import type { SavedTemplate } from "@/lib/probes/savedTemplates";

const EXAMPLE_VALUES: Record<string, string> = {
  title: "Juniper Workspace",
  summary: "A reusable surface filled with fresh synthetic data.",
  status: "Ready for review",
  owner: "Morgan Lee",
  decision: "Needs review",
  next_step: "Confirm the sample workflow.",
};

export function createExampleHydration(template: SavedTemplate): string {
  const hydration: Record<string, unknown> = {};
  for (const path of template.requiredDataPaths) {
    const segments = path
      .split("/")
      .slice(1)
      .map((segment) => segment.replaceAll("~1", "/").replaceAll("~0", "~"));
    if (segments.length === 0) continue;

    let current = hydration;
    for (const segment of segments.slice(0, -1)) {
      const nested = current[segment];
      if (!isRecord(nested)) current[segment] = {};
      current = current[segment] as Record<string, unknown>;
    }
    const key = segments.at(-1);
    if (key) {
      current[key] = EXAMPLE_VALUES[key] ?? `Synthetic ${key.replaceAll("_", " ")}`;
    }
  }

  return `${JSON.stringify(hydration, null, 2)}\n`;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function collectHydrationData(
  operations: A2UIOperation[] | undefined,
): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const operation of operations ?? []) {
    const update = operation.updateDataModel;
    if (isRecord(update) && update.path === "/" && isRecord(update.value)) {
      Object.assign(data, update.value);
      continue;
    }

    const createSurface = operation.createSurface;
    if (isRecord(createSurface) && isRecord(createSurface.dataModel)) {
      Object.assign(data, createSurface.dataModel);
    }
  }

  return data;
}
