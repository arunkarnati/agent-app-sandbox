import type { Message } from "@ag-ui/client";
import type { A2UIActivityUpdate, A2UIOperation } from "@/lib/a2ui/a2uiMessages";

export type SectionTrace = {
  section_id: string;
  heading: string;
  express_source?: string;
  compiled_operations?: A2UIOperation[];
  emitted_operations?: A2UIOperation[];
  validation?: unknown;
  status: string;
  error?: string;
};

export type ExpressPageBuilderTrace = {
  probe: "a2ui-express-page-builder";
  mode: "page-build" | "targeted-update";
  surface_id: string;
  catalog_id: string;
  scaffold_operations?: A2UIOperation[];
  sections?: SectionTrace[];
  final_review?: Record<string, unknown>;
  prior_component_ids?: string[];
  prior_state?: Record<string, unknown>;
  express_source?: string;
  compiled_operations?: A2UIOperation[];
  resulting_component_ids?: string[];
  resulting_state?: Record<string, unknown>;
  emitted_operations: A2UIOperation[];
  valid: boolean;
  validation: unknown;
};

export type SectionProgress = {
  sectionId: string;
  heading: string;
  status: "designing" | "populated" | "failed";
  completionOrder?: number;
  error?: string;
};

type ProgressState = {
  sections: SectionProgress[];
  scaffoldMessageId?: string;
  completionCount: number;
};

function parseTrace(content: unknown): ExpressPageBuilderTrace | undefined {
  let value = content;
  if (typeof content === "string") {
    try {
      value = JSON.parse(content);
    } catch {
      return undefined;
    }
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "probe" in value &&
    value.probe === "a2ui-express-page-builder" &&
    "emitted_operations" in value &&
    Array.isArray(value.emitted_operations)
  ) {
    return value as ExpressPageBuilderTrace;
  }

  return undefined;
}

export function getPageBuilderTraces(messages: Message[]): ExpressPageBuilderTrace[] {
  return messages.flatMap((message) => {
    if (message.role !== "tool") return [];
    const trace = parseTrace(message.content);
    return trace ? [trace] : [];
  });
}

function getUpdatedComponents(operations: A2UIOperation[]): unknown[] {
  return operations.flatMap((operation) => {
    if (typeof operation !== "object" || operation === null) return [];
    const update = operation.updateComponents;
    if (typeof update !== "object" || update === null || !("components" in update)) {
      return [];
    }
    return Array.isArray(update.components) ? update.components : [];
  });
}

function getScaffoldSections(operations: A2UIOperation[]): SectionProgress[] {
  return getUpdatedComponents(operations).flatMap((component) => {
    if (typeof component !== "object" || component === null) return [];
    const id = "id" in component ? component.id : undefined;
    const text = "text" in component ? component.text : undefined;
    if (
      typeof id !== "string" ||
      !id.endsWith("_content") ||
      typeof text !== "string" ||
      !text.startsWith("Loading ")
    ) {
      return [];
    }

    return [
      {
        sectionId: id.slice(0, -"_content".length),
        heading: text.slice("Loading ".length).replace(/…$/, ""),
        status: "designing" as const,
      },
    ];
  });
}

function completesSection(components: unknown[], sectionId: string): boolean {
  return components.some((component) => {
    if (
      typeof component !== "object" ||
      component === null ||
      !("id" in component) ||
      typeof component.id !== "string"
    ) {
      return false;
    }

    return component.id === sectionId || component.id.startsWith(`${sectionId}_`);
  });
}

export function getSectionProgress(
  activityUpdates: A2UIActivityUpdate[],
  messages: Message[],
): SectionProgress[] {
  const progress = activityUpdates.reduce<ProgressState>(
    (state, { messageId, operations }) => {
      const scaffold = getScaffoldSections(operations);
      if (scaffold.length > 0) {
        return {
          sections: scaffold,
          scaffoldMessageId: messageId,
          completionCount: 0,
        };
      }

      const components = getUpdatedComponents(operations);
      let completionCount = state.completionCount;
      const sections = state.sections.map((section) => {
        if (
          section.status !== "designing" ||
          !completesSection(components, section.sectionId)
        ) {
          return section;
        }

        completionCount += 1;
        return {
          ...section,
          status: "populated" as const,
          completionOrder: completionCount,
        };
      });

      return { ...state, sections, completionCount };
    },
    { sections: [], completionCount: 0 },
  );

  if (!progress.scaffoldMessageId) return progress.sections;

  const scaffoldIndex = messages.findIndex(
    (message) => message.id === progress.scaffoldMessageId,
  );
  const completedBuildTrace = messages
    .slice(scaffoldIndex + 1)
    .flatMap((message) => {
      if (message.role !== "tool") return [];
      const trace = parseTrace(message.content);
      return trace?.mode === "page-build" ? [trace] : [];
    })
    .at(-1);

  return progress.sections.map((section) => {
    const trace = completedBuildTrace?.sections?.find(
      (candidate) => candidate.section_id === section.sectionId,
    );
    return trace?.status === "failed"
      ? { ...section, status: "failed", error: trace.error }
      : section;
  });
}

function getComponentIds(components: unknown[]): string[] {
  return components.flatMap((component) => {
    if (
      typeof component !== "object" ||
      component === null ||
      !("id" in component) ||
      typeof component.id !== "string"
    ) {
      return [];
    }
    return [component.id];
  });
}

export function getSurfaceHistory(activityUpdates: A2UIActivityUpdate[]) {
  const history = activityUpdates.reduce<{
    knownSections: Map<string, string>;
    entries: {
      id: number;
      label: string;
      operationCount: number;
      componentCount: number;
    }[];
  }>(
    ({ knownSections: previousSections, entries }, { operations }, index) => {
      const components = getUpdatedComponents(operations);
      const componentIds = getComponentIds(components);
      const knownSections = new Map(previousSections);
      const scaffoldHeadings = components.flatMap((component) => {
        if (
          typeof component !== "object" ||
          component === null ||
          !("id" in component) ||
          !("text" in component) ||
          typeof component.id !== "string" ||
          typeof component.text !== "string" ||
          !component.id.endsWith("_content") ||
          !component.text.startsWith("Loading ")
        ) {
          return [];
        }

        const heading = component.text.slice("Loading ".length).replace(/…$/, "");
        knownSections.set(component.id.slice(0, -"_content".length), heading);
        return [heading];
      });
      const updatedSections = [...knownSections].filter(([sectionId]) =>
        componentIds.some((id) => id === sectionId || id.startsWith(`${sectionId}_`)),
      );
      let label = "Updated surface";
      if (scaffoldHeadings.length > 0) {
        label = `Page scaffold · ${scaffoldHeadings.join(", ")}`;
      } else if (updatedSections.length > 0) {
        label = `Updated ${updatedSections.map(([, heading]) => heading).join(", ")}`;
      }

      return {
        knownSections,
        entries: [
          ...entries,
          {
            id: index + 1,
            label,
            operationCount: operations.length,
            componentCount: componentIds.length,
          },
        ],
      };
    },
    { knownSections: new Map(), entries: [] },
  );

  return history.entries;
}
