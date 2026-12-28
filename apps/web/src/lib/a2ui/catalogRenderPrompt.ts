export function createCatalogRenderPrompt({
  componentName,
  description,
  schema,
}: {
  componentName: string;
  description?: string;
  schema: Record<string, unknown>;
}) {
  const componentDescription = description
    ? `Its catalog description is: ${description}`
    : "Use the component according to its declared catalog properties.";
  const properties = getProperties(schema);

  return [
    `Create one small A2UI v1.0 surface that demonstrates the catalog component "${componentName}".`,
    `Use the A2UI v1.0 catalog advertised by this backend. ${componentDescription}`,
    `The emitted component tree must include "${componentName}"; do not substitute another component.`,
    `Use these declared properties: ${properties}.`,
    "Use exactly one compact section. Keep this component as its visual focus and put all supporting components in that same section.",
    "Use concrete synthetic literals for required properties where possible; choose literal enum values instead of data bindings.",
    "Use synthetic labels and values only.",
    "Add only the supporting components needed to render the example. Do not look up external data or use real external URLs; use reserved example.test URLs for URL properties.",
    "Use the backend's A2UI generation capability and emit A2UI surface activities so the rendered result appears in chat. Do not answer with prose alone.",
  ].join(" ");
}

function getProperties(schema: Record<string, unknown>) {
  const properties = getRecord(schema.properties);
  if (!properties) return "no properties are declared";

  const required = getStringArray(schema.required);
  const summaries = Object.entries(properties)
    .filter(([name]) => name !== "component" && name !== "@call")
    .map(([name, value]) => {
      const property = getRecord(value) ?? {};
      const requirement = required.includes(name) ? "required" : "optional";
      const type = getTypeLabel(property);
      const choices = getSchemaChoices(property);
      const allowed =
        choices.length > 0
          ? `; allowed values: ${choices.slice(0, 8).join(", ")}${choices.length > 8 ? `, and ${choices.length - 8} more` : ""}`
          : "";
      const propertyDescription = getString(property.description);
      const detail = propertyDescription ? `: ${propertyDescription}` : "";
      return `${name} (${type}, ${requirement}${allowed})${detail}`;
    });

  return summaries.length > 0 ? summaries.join("; ") : "no additional properties";
}

function getSchemaChoices(schema: Record<string, unknown>): string[] {
  const choices = getStringArray(schema.enum);
  if (choices.length > 0) return choices;

  return getRecordArray(schema.oneOf ?? schema.anyOf)
    .flatMap(getSchemaChoices)
    .filter((choice, index, allChoices) => allChoices.indexOf(choice) === index);
}

function getTypeLabel(schema: Record<string, unknown>): string {
  const reference = getString(schema.$ref);
  if (reference) return reference.split(/[/#]/).filter(Boolean).at(-1) ?? "reference";

  const type = getString(schema.type);
  if (type) return type;

  const types = getStringArray(schema.type);
  if (types.length > 0) return types.join(" or ");

  const alternatives = getRecordArray(schema.oneOf ?? schema.anyOf)
    .map(getTypeLabel)
    .filter((value, index, allValues) => allValues.indexOf(value) === index);
  if (alternatives.length > 0) return alternatives.join(" or ");

  if (schema.const !== undefined) return `constant ${String(schema.const)}`;
  return "schema value";
}

function getRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function getRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value
        .map(getRecord)
        .filter((record): record is Record<string, unknown> => record !== undefined)
    : [];
}

function getString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function getStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
