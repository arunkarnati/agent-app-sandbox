import {
  AgentFunctionResponseMessageSchema,
  CallRendererFunctionMessageSchema,
  CreateSurfaceMessageSchema,
  DeleteSurfaceMessageSchema,
  getComponentReferences,
  PayloadValidator,
  STRICT_VALIDATION,
  UpdateComponentsMessageSchema,
  UpdateDataModelMessageSchema,
} from "@a2ui/web_core/v1_0";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";

const operationSchemas = {
  agentFunctionResponse: AgentFunctionResponseMessageSchema,
  callRendererFunction: CallRendererFunctionMessageSchema,
  createSurface: CreateSurfaceMessageSchema,
  deleteSurface: DeleteSurfaceMessageSchema,
  updateComponents: UpdateComponentsMessageSchema,
  updateDataModel: UpdateDataModelMessageSchema,
};
const componentValidator = new PayloadValidator(basicCatalog, STRICT_VALIDATION);

export function validateSnapshotOperations(operations: unknown[]) {
  for (const [index, operation] of operations.entries()) {
    const error = validateOperation(operation);
    if (error) return { operationNumber: index + 1, message: error };
  }

  return (
    validateOperationSequence(operations) ??
    validateComponentDefinitions(operations) ??
    validateComponentTree(operations)
  );
}

function validateOperationSequence(operations: unknown[]) {
  const createdSurfaces = new Set<string>();

  for (const [index, operation] of operations.entries()) {
    if (!isRecord(operation)) continue;
    const kind = Object.keys(operation).find(
      (key) => key !== "version" && key in operationSchemas,
    );
    if (!kind || !isRecord(operation[kind])) continue;

    const payload = operation[kind];
    const surfaceId = typeof payload.surfaceId === "string" ? payload.surfaceId : null;
    if (!surfaceId) continue;

    if (kind === "createSurface") {
      if (createdSurfaces.has(surfaceId)) {
        return {
          operationNumber: index + 1,
          message: `surface "${surfaceId}" was already created.`,
        };
      }
      createdSurfaces.add(surfaceId);
      continue;
    }

    if (
      ["updateComponents", "updateDataModel", "deleteSurface"].includes(kind) &&
      !createdSurfaces.has(surfaceId)
    ) {
      return {
        operationNumber: index + 1,
        message: `surface "${surfaceId}" must be created before this operation.`,
      };
    }

    if (kind === "deleteSurface") createdSurfaces.delete(surfaceId);
  }

  return null;
}

function validateComponentDefinitions(operations: unknown[]) {
  for (const [index, operation] of operations.entries()) {
    if (!isRecord(operation)) continue;
    const kind = Object.keys(operation).find(
      (key) => key === "createSurface" || key === "updateComponents",
    );
    const payload = kind ? operation[kind] : undefined;
    if (!isRecord(payload) || !Array.isArray(payload.components)) continue;

    for (const component of payload.components) {
      if (!isRecord(component)) continue;
      try {
        componentValidator.validateComponent(component);
      } catch (error) {
        const label =
          typeof component.id === "string"
            ? `Component "${component.id}"`
            : "Component";
        return {
          operationNumber: index + 1,
          message: `${label}: ${error instanceof Error ? error.message : "Invalid definition."}`,
        };
      }
    }
  }

  return null;
}

function validateComponentTree(operations: unknown[]) {
  const components = new Map<
    string,
    { definition: Record<string, unknown>; operationNumber: number }
  >();

  for (const [index, operation] of operations.entries()) {
    if (!isRecord(operation)) continue;
    if ("deleteSurface" in operation) components.clear();
    if (
      isRecord(operation.createSurface) &&
      Array.isArray(operation.createSurface.components)
    ) {
      components.clear();
      addComponents(components, operation.createSurface.components, index + 1);
    }
    if (
      isRecord(operation.updateComponents) &&
      Array.isArray(operation.updateComponents.components)
    ) {
      addComponents(components, operation.updateComponents.components, index + 1);
    }
  }

  if (!components.has("root")) {
    return {
      operationNumber: operations.length,
      message: 'Surface has no component with the required id "root".',
    };
  }

  for (const [id, component] of components) {
    for (const [reference, property] of getComponentReferences(
      component.definition,
      basicCatalog,
    )) {
      if (!components.has(reference)) {
        return {
          operationNumber: component.operationNumber,
          message: `Component "${id}" references missing component "${reference}" at ${property}.`,
        };
      }
    }
  }

  return null;
}

function addComponents(
  target: Map<string, { definition: Record<string, unknown>; operationNumber: number }>,
  values: unknown[],
  operationNumber: number,
) {
  for (const value of values) {
    if (isRecord(value) && typeof value.id === "string") {
      target.set(value.id, { definition: value, operationNumber });
    }
  }
}

function validateOperation(operation: unknown) {
  if (!isRecord(operation)) return "Expected an A2UI operation object.";

  const kind = Object.keys(operation).find(
    (key) => key !== "version" && key in operationSchemas,
  ) as keyof typeof operationSchemas | undefined;
  if (!kind) return "Expected a supported A2UI v1.0 operation.";

  if (
    kind === "updateDataModel" &&
    isRecord(operation.updateDataModel) &&
    !("value" in operation.updateDataModel)
  ) {
    return "Missing required field: updateDataModel.value";
  }

  const result = operationSchemas[kind].safeParse(operation);
  if (result.success) return null;

  const issue = result.error.issues[0];
  if (!issue) return "Invalid operation.";
  const field = issue.path.join(".");
  if (issue.message === "Required" && field) {
    return `Missing required field: ${field}`;
  }
  return field ? `${field}: ${issue.message}` : issue.message;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
