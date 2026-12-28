import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";

export type A2UISnapshotMessageSummary = {
  number: number;
  operationName: string;
  label: string;
  description: string;
  contents: string[];
  components: { id: string; type: string; bindings: string[] }[];
  dataPath?: string;
  dataValue?: unknown;
  hasDataValue: boolean;
};

export function summarizeSnapshotMessages(
  operations: A2UIOperation[],
): A2UISnapshotMessageSummary[] {
  return operations.map((operation, index) => {
    const [operationName, payload] = Object.entries(operation).find(
      ([key]) => key !== "version",
    ) ?? ["unknown", undefined];

    return {
      number: index + 1,
      operationName,
      label: operationLabel(operationName),
      components: getOperationComponents(operationName, payload),
      dataPath: getOperationDataPath(operationName, payload),
      ...getOperationDataValue(operationName, payload),
      ...describeOperation(operationName, payload),
    };
  });
}

function getOperationDataValue(operationName: string, payload: unknown) {
  if (!isRecord(payload)) return { hasDataValue: false };
  if (operationName === "updateDataModel" && "value" in payload) {
    return { hasDataValue: true, dataValue: payload.value };
  }
  if (operationName === "createSurface" && "dataModel" in payload) {
    return { hasDataValue: true, dataValue: payload.dataModel };
  }
  return { hasDataValue: false };
}

function getOperationDataPath(operationName: string, payload: unknown) {
  if (operationName !== "updateDataModel" || !isRecord(payload)) return undefined;
  return typeof payload.path === "string" ? payload.path : "/";
}

function getOperationComponents(operationName: string, payload: unknown) {
  if (
    (operationName !== "createSurface" && operationName !== "updateComponents") ||
    !isRecord(payload) ||
    !Array.isArray(payload.components)
  ) {
    return [];
  }

  return payload.components.flatMap((component) =>
    isRecord(component) &&
    typeof component.id === "string" &&
    typeof component.component === "string"
      ? [
          {
            id: component.id,
            type: component.component,
            bindings: getDataBindings(component),
          },
        ]
      : [],
  );
}

function getDataBindings(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(getDataBindings);
  if (!isRecord(value)) return [];

  return [
    ...(typeof value["@path"] === "string" ? [value["@path"]] : []),
    ...Object.values(value).flatMap(getDataBindings),
  ];
}

function describeOperation(
  operationName: string,
  payload: unknown,
): Pick<A2UISnapshotMessageSummary, "description" | "contents"> {
  if (!isRecord(payload)) {
    return { description: "Carries this A2UI operation.", contents: [] };
  }

  if (operationName === "createSurface") {
    const components = Array.isArray(payload.components) ? payload.components : [];
    const contents = components.length > 0 ? ["Component structure"] : [];

    if (isRecord(payload.dataModel)) {
      contents.push("Initial data model");
    }

    return {
      description: isRecord(payload.dataModel)
        ? "Creates the surface and includes its initial data in the same message."
        : "Creates the surface and component structure without initial data.",
      contents,
    };
  }

  if (operationName === "updateDataModel") {
    const path = typeof payload.path === "string" ? payload.path : "/";
    return {
      description: `Applies data at ${path} in a separate message.`,
      contents: ["Data model update"],
    };
  }

  if (operationName === "updateComponents") {
    return {
      description: "Updates the component structure on the existing surface.",
      contents: ["Component structure"],
    };
  }

  return {
    description: `Applies the ${operationLabel(operationName)} operation.`,
    contents: [],
  };
}

function operationLabel(value: string): string {
  return value
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
