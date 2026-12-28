import { getComponentReferences, type ComponentDefinition } from "@a2ui/web_core/v1_0";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";

type ComponentDefinitionRecord = {
  id: string;
  type: string;
  definition: ComponentDefinition;
};

type ComponentTreeNode = {
  id: string;
  type: string;
  children: ComponentTreeNode[];
};

export function SnapshotComponentTree({
  operations,
  onSelectComponent,
}: {
  operations: A2UIOperation[];
  onSelectComponent?: (componentId: string) => void;
}) {
  const components = getCurrentComponents(operations);
  const visited = new Set<string>();
  const root = buildTreeNode("root", components, new Set(), visited);
  const unlinked = [...components.keys()].filter((id) => !visited.has(id));

  return (
    <section aria-labelledby="snapshot-component-tree-title">
      <h3 id="snapshot-component-tree-title" className="mb-2 text-sm font-semibold">
        Component hierarchy
      </h3>
      {root ? (
        <ul className="space-y-1 rounded-lg border border-slate-200 bg-white p-3">
          <ComponentTreeBranch node={root} onSelectComponent={onSelectComponent} />
          {unlinked.length > 0 ? (
            <li className="pt-2">
              <p className="text-xs font-medium text-slate-500">Unlinked components</p>
              <ul className="mt-1 space-y-1">
                {unlinked.map((id) => {
                  const node = buildTreeNode(id, components, new Set(), visited);
                  return node ? (
                    <ComponentTreeBranch
                      key={id}
                      node={node}
                      onSelectComponent={onSelectComponent}
                    />
                  ) : null;
                })}
              </ul>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-500">
          No root component is available at this message.
        </p>
      )}
    </section>
  );
}

function ComponentTreeBranch({
  node,
  onSelectComponent,
}: {
  node: ComponentTreeNode;
  onSelectComponent?: (componentId: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelectComponent?.(node.id)}
        className="rounded px-1 py-0.5 text-left text-xs hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600"
      >
        <span className="font-mono font-semibold text-indigo-800">{node.id}</span>
        <span className="text-slate-500"> · {node.type}</span>
      </button>
      {node.children.length > 0 ? (
        <ul className="ml-3 border-l border-slate-200 pl-2">
          {node.children.map((child) => (
            <ComponentTreeBranch
              key={child.id}
              node={child}
              onSelectComponent={onSelectComponent}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function getCurrentComponents(operations: A2UIOperation[]) {
  const components = new Map<string, ComponentDefinitionRecord>();

  for (const operation of operations) {
    if ("deleteSurface" in operation || "createSurface" in operation) {
      components.clear();
    }
    const payload = Object.entries(operation).find(
      ([kind]) => kind === "createSurface" || kind === "updateComponents",
    )?.[1];
    if (!isRecord(payload) || !Array.isArray(payload.components)) continue;
    const definitions = payload.components;
    for (const value of definitions) {
      if (!isRecord(value) || typeof value.id !== "string") continue;
      components.set(value.id, {
        id: value.id,
        type: typeof value.component === "string" ? value.component : "Unknown",
        definition: value as ComponentDefinition,
      });
    }
  }

  return components;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function buildTreeNode(
  id: string,
  components: Map<string, ComponentDefinitionRecord>,
  path: Set<string>,
  visited: Set<string>,
): ComponentTreeNode | null {
  const component = components.get(id);
  if (!component || path.has(id)) return null;
  path.add(id);
  visited.add(id);

  const childIds = new Set(
    getComponentReferences(component.definition, basicCatalog).map(
      ([reference]) => reference,
    ),
  );
  const children = [...childIds].flatMap((childId) => {
    const child = buildTreeNode(childId, components, new Set(path), visited);
    return child ? [child] : [];
  });

  return { id: component.id, type: component.type, children };
}
