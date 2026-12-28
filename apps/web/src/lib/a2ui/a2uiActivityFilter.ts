import { z } from "zod";
import type {
  A2UIActivityOperationBatch,
  A2UIOperation,
} from "@/lib/a2ui/a2uiMessages";
import {
  A2UI_PROTOCOLS,
  getA2UIProtocol,
  type A2UIProtocol,
  type A2UIProtocolVersion,
} from "@/lib/a2ui/a2uiProtocol";

const surfaceMessageSchema = z.object({
  surfaceId: z.string().min(1),
});

const createSurfacePayloadSchema = surfaceMessageSchema
  .extend({ catalogId: z.string().optional() })
  .passthrough();
const operationVersionSchema = z.string().min(1);

const operationSchema = z.union([
  z
    .object({
      version: operationVersionSchema,
      createSurface: createSurfacePayloadSchema,
    })
    .strict(),
  z
    .object({
      version: operationVersionSchema,
      updateComponents: surfaceMessageSchema.passthrough(),
    })
    .strict(),
  z
    .object({
      version: operationVersionSchema,
      updateDataModel: surfaceMessageSchema.passthrough(),
    })
    .strict(),
]);

type SurfaceOperation = z.infer<typeof operationSchema>;
type FilterA2UIActivityOptions = {
  surfaceId: string;
  catalogIdOverride?: string;
};

export type A2UIProtocolBatch = {
  protocol: A2UIProtocol;
  operations: A2UIOperation[];
};

function getOperationSurfaceId(operation: SurfaceOperation): string {
  if ("createSurface" in operation) {
    return operation.createSurface.surfaceId;
  }
  if ("updateComponents" in operation) {
    return operation.updateComponents.surfaceId;
  }
  return operation.updateDataModel.surfaceId;
}

/**
 * Keep one supported protocol and catalog for the requested surface batch.
 *
 * Only A2UI v1.0 is supported. Wrong catalogs and malformed operations are
 * rejected before rendering; the A2UI provider still owns full wire validation.
 */
export function filterA2UIActivityOperations(
  activityOperations: A2UIActivityOperationBatch,
  { surfaceId, catalogIdOverride }: FilterA2UIActivityOptions,
): A2UIProtocolBatch | undefined {
  const accepted: A2UIOperation[] = [];
  let activeVersion: A2UIProtocolVersion | undefined;

  for (const rawOperation of activityOperations) {
    const parsed = operationSchema.safeParse(rawOperation);
    if (!parsed.success) {
      continue;
    }

    const operation = parsed.data;
    if (getOperationSurfaceId(operation) !== surfaceId) {
      continue;
    }

    const protocol = getA2UIProtocol(operation.version);
    if (!protocol) {
      return undefined;
    }
    if (activeVersion && activeVersion !== protocol.version) {
      return undefined;
    }
    activeVersion = protocol.version;

    if ("createSurface" in operation) {
      const expectedCatalogId =
        operation.version === "1.0" && catalogIdOverride
          ? catalogIdOverride
          : protocol.catalogId;
      if (operation.createSurface.catalogId !== expectedCatalogId) {
        return undefined;
      }
    }

    accepted.push(rawOperation);
  }

  if (!activeVersion || accepted.length === 0) {
    return undefined;
  }

  return {
    protocol: A2UI_PROTOCOLS[activeVersion],
    operations: accepted,
  };
}
