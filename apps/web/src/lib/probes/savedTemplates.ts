import { z } from "zod";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";

const savedTemplateSchema = z
  .object({
    template_id: z.string().min(1),
    name: z.string(),
    protocol_version: z.literal("1.0"),
    catalog_id: z.string().url(),
    required_data_paths: z.array(z.string()),
    created_at: z.string(),
  })
  .transform((template) => ({
    templateId: template.template_id,
    name: template.name,
    protocolVersion: template.protocol_version,
    catalogId: template.catalog_id,
    requiredDataPaths: template.required_data_paths,
    createdAt: template.created_at,
  }));

const savedTemplateListSchema = z.object({
  templates: z.array(savedTemplateSchema),
});

const savedTemplateCreateSchema = z.object({
  template: savedTemplateSchema,
});

const savedTemplateOperationSchema = z
  .record(z.string(), z.unknown())
  .refine((operation) => operation.version === "1.0", {
    message: "Saved-template rendering supports only A2UI v1.0 operations.",
  });

const savedTemplateRenderSchema = z.object({
  template: savedTemplateSchema,
  a2ui_operations: z.array(savedTemplateOperationSchema),
});

const errorSchema = z.object({
  detail: z.string().optional(),
  error: z.string().optional(),
});

export type SavedTemplate = z.infer<typeof savedTemplateSchema>;
export type SavedTemplateRender = {
  template: SavedTemplate;
  operations: A2UIOperation[];
};

async function requestJson<Schema extends z.ZodTypeAny>(
  url: string,
  init: RequestInit,
  schema: Schema,
  errorMessage: string,
): Promise<z.output<Schema>> {
  const response = await fetch(url, init);
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(errorMessage);
  }

  if (!response.ok) {
    const parsedError = errorSchema.safeParse(payload);
    const detail = parsedError.success
      ? (parsedError.data.detail ?? parsedError.data.error)
      : undefined;
    throw new Error(detail ?? errorMessage);
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("The backend returned an invalid saved-template response.");
  }

  return parsed.data;
}

export function loadSavedTemplates(): Promise<SavedTemplate[]> {
  return requestJson(
    "/api/probes/saved-templates",
    { cache: "no-store" },
    savedTemplateListSchema,
    "Could not load saved templates.",
  ).then(({ templates }) => templates);
}

export function saveCurrentSurfaceTemplate(
  name: string,
  operations: A2UIOperation[],
): Promise<SavedTemplate> {
  return requestJson(
    "/api/probes/saved-templates",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, a2ui_operations: operations }),
    },
    savedTemplateCreateSchema,
    "Could not save the surface.",
  ).then(({ template }) => template);
}

export function renderSavedTemplate(
  templateId: string,
  hydrationData: Record<string, unknown>,
): Promise<SavedTemplateRender> {
  return requestJson(
    "/api/probes/saved-templates/render",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        template_id: templateId,
        hydration_data: hydrationData,
      }),
    },
    savedTemplateRenderSchema,
    "Could not render the template.",
  ).then(({ template, a2ui_operations }) => ({
    template,
    operations: a2ui_operations,
  }));
}
