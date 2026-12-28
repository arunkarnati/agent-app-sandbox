import type { GlobalNavigationTarget } from "@/components/navigation/navigationCatalog";
import {
  GLOBAL_SHORTCUTS,
  PANEL_SHORTCUTS,
} from "@/components/navigation/keyboardShortcutCatalog";
import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";
import { getServiceActionState } from "@/lib/services/serviceActionState";
import { getServiceStatusLabel } from "@/lib/services/serviceStatus";
import type { ServiceSnapshot, ServiceState } from "@/lib/services/types";

type PaletteCommandBase = {
  id: string;
  label: string;
};

export type NavigationPaletteCommand = PaletteCommandBase & {
  kind: "navigation";
  section: string;
  href: string;
};

export type ServicePaletteCommand = PaletteCommandBase & {
  kind: "service";
  serviceId: string;
  action: "start" | "stop";
  status?: ServiceState;
  statusLabel: string;
  disabled: boolean;
};

export type ServiceEndpointCommand = PaletteCommandBase & {
  kind: "service-endpoint";
  serviceId: string;
  action: "open-endpoint" | "copy-endpoint";
  endpoint: string;
  href?: string;
  target?: "_blank";
  status?: ServiceState;
  statusLabel: string;
  disabled: boolean;
};

export type GlobalAction =
  | "open-chat"
  | "toggle-inspector"
  | "show-shortcuts"
  | "start-fresh-chat";

export type GlobalActionCommand = PaletteCommandBase & {
  kind: "action";
  action: GlobalAction;
};

export type PaletteCommand =
  | NavigationPaletteCommand
  | GlobalActionCommand
  | ServicePaletteCommand
  | ServiceEndpointCommand;

export type CommandPaletteModel = {
  navigationGroups: Array<{
    type: string;
    commands: NavigationPaletteCommand[];
  }>;
  actionCommands: GlobalActionCommand[];
  serviceCommands: ServicePaletteCommand[];
  serviceEndpointCommands: ServiceEndpointCommand[];
  commands: PaletteCommand[];
};

function normalizeSearchText(value: string) {
  return value.toLocaleLowerCase().trim();
}

function matchesQuery(value: string, query: string) {
  const searchTerms = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  const searchableText = normalizeSearchText(value);
  return searchTerms.every((term) => searchableText.includes(term));
}

export function createCommandPaletteModel({
  query,
  navigationTargets,
  serviceData,
  pendingService,
  includeProbeActions,
}: {
  query: string;
  navigationTargets: readonly GlobalNavigationTarget[];
  serviceData?: ServiceSnapshot;
  pendingService?: string;
  includeProbeActions: boolean;
}): CommandPaletteModel {
  const navigationGroups = new Map<string, NavigationPaletteCommand[]>();

  for (const target of navigationTargets) {
    if (
      !matchesQuery(
        `${target.label} ${target.sections.join(" ")} ${target.href}`,
        query,
      )
    ) {
      continue;
    }

    const section = target.sections[0] ?? "Other";
    const commands = navigationGroups.get(section) ?? [];
    commands.push({
      id: `page:${target.href}`,
      kind: "navigation",
      label: target.label,
      section,
      href: target.href,
    });
    navigationGroups.set(section, commands);
  }

  const serviceCommands = SERVICE_CATALOG.flatMap((service) => {
    if (!service.launchable) return [];

    const status = serviceData?.services[service.id];
    const statusLabel = getServiceStatusLabel(status);
    const actionState = getServiceActionState(service, status);
    return (["start", "stop"] as const).map((action) => {
      const canRun = action === "start" ? actionState.canStart : actionState.canStop;
      const actionLabel = action === "start" ? actionState.startLabel : "Stop";
      return {
        id: `service:${service.id}:${action}`,
        kind: "service" as const,
        label:
          action === "start" && actionState.startLabel !== "Start"
            ? actionLabel
            : `${actionLabel} ${service.name}`,
        serviceId: service.id,
        action,
        status,
        statusLabel,
        disabled: !canRun || Boolean(pendingService),
      };
    });
  }).filter((command) =>
    matchesQuery(`${command.label} ${command.statusLabel} ${command.action}`, query),
  );
  const serviceEndpointCommands = SERVICE_CATALOG.flatMap((service) => {
    const status = serviceData?.services[service.id];
    const statusLabel = getServiceStatusLabel(status);
    return (service.paletteActions ?? []).map((paletteAction) => ({
      id: `service:${service.id}:${paletteAction.type}`,
      kind: "service-endpoint" as const,
      label: paletteAction.label,
      serviceId: service.id,
      action: paletteAction.type,
      endpoint: service.endpoint,
      href: paletteAction.type === "open-endpoint" ? service.endpointHref : undefined,
      target:
        paletteAction.type === "open-endpoint" ? service.endpointTarget : undefined,
      status,
      statusLabel,
      disabled: paletteAction.requiresReachable === true && status?.reachable !== true,
    }));
  }).filter((command) =>
    matchesQuery(`${command.label} ${command.statusLabel} ${command.action}`, query),
  );

  const actionCommands = [
    ...(includeProbeActions
      ? [
          {
            id: "action:open-chat",
            kind: "action" as const,
            action: "open-chat" as const,
            label: "Open Chat",
            searchText: PANEL_SHORTCUTS.chat.display.join(" "),
          },
        ]
      : []),
    {
      id: "action:toggle-inspector",
      kind: "action" as const,
      action: "toggle-inspector" as const,
      label: "Toggle Inspector",
      searchText: PANEL_SHORTCUTS.inspector.display.join(" "),
    },
    {
      id: "action:show-shortcuts",
      kind: "action" as const,
      action: "show-shortcuts" as const,
      label: "Show Keyboard Shortcuts",
      searchText: GLOBAL_SHORTCUTS.shortcuts.display.join(" "),
    },
    ...(includeProbeActions
      ? [
          {
            id: "action:start-fresh-chat",
            kind: "action" as const,
            action: "start-fresh-chat" as const,
            label: "Start Fresh Chat",
            searchText: "current probe",
          },
        ]
      : []),
  ]
    .filter((command) => matchesQuery(`${command.label} ${command.searchText}`, query))
    .map(({ searchText: _searchText, ...command }) => command);

  const groupedNavigationCommands = [...navigationGroups.entries()].map(
    ([type, commands]) => ({ type, commands }),
  );
  const navigationCommands = groupedNavigationCommands.flatMap(
    ({ commands }) => commands,
  );

  return {
    navigationGroups: groupedNavigationCommands,
    actionCommands,
    serviceCommands,
    serviceEndpointCommands,
    commands: [
      ...navigationCommands,
      ...actionCommands,
      ...serviceCommands,
      ...serviceEndpointCommands,
    ],
  };
}

export function getNextCommandIndex(
  commands: readonly PaletteCommand[],
  currentIndex: number,
  direction: 1 | -1,
) {
  if (commands.length === 0) return currentIndex;

  for (let offset = 1; offset <= commands.length; offset += 1) {
    const index =
      (currentIndex + direction * offset + commands.length) % commands.length;
    const command = commands[index];
    if (
      command?.kind === "navigation" ||
      command?.kind === "action" ||
      ((command?.kind === "service" || command?.kind === "service-endpoint") &&
        !command.disabled)
    ) {
      return index;
    }
  }

  return currentIndex;
}
