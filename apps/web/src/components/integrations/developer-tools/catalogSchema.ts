export function parseOptionalCatalogSchema(
  value: string,
): Record<string, unknown> | undefined {
  if (!value.trim()) {
    return undefined;
  }

  let catalog: unknown;
  try {
    catalog = JSON.parse(value);
  } catch {
    throw new Error("Catalog must be valid JSON.");
  }

  if (typeof catalog !== "object" || catalog === null || Array.isArray(catalog)) {
    throw new Error("Catalog must be a JSON object.");
  }

  return catalog as Record<string, unknown>;
}
