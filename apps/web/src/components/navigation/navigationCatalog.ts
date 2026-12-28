import { INTEGRATION_METADATA } from "@/components/integrations/integrationMetadata";
import { PLAYGROUND_SPACE_METADATA } from "@/components/playground/playgroundSpaceMetadata";
import { MERMAID_DIAGRAMS } from "@/lib/diagrams/diagramCatalog";
import { PROBE_CATALOG } from "@/lib/probes/probeCatalog";
import { REFERENCE_CATALOG } from "@/lib/references/referenceCatalog";
import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";

export type NavigationItem = {
  href: string;
  label: string;
};

export type NavigationGroup = {
  kind: "workspace" | "utility";
  label: string;
  href: string;
  description: string;
  items: readonly NavigationItem[];
};

export const NAVIGATION_GROUPS: readonly NavigationGroup[] = [
  {
    kind: "utility",
    label: "Dashboard",
    href: "/",
    description:
      "Check local services, view configuration, and open service setup guides.",
    items: [
      { href: "/configuration", label: "Local configuration" },
      ...SERVICE_CATALOG.map((service) => ({
        href: `/service-guides/${service.id}`,
        label: `${service.name} guide`,
      })),
    ],
  },
  {
    kind: "workspace",
    label: "Probes",
    href: "/probes",
    description:
      "A probe is a focused agent, protocol, or tool experiment with visible events and results.",
    items: PROBE_CATALOG.map((probe) => ({
      href: probe.href,
      label: probe.title,
    })),
  },
  {
    kind: "workspace",
    label: "Playgrounds",
    href: "/playgrounds",
    description:
      "A playground is a local interactive preview using synthetic data, without an agent run.",
    items: PLAYGROUND_SPACE_METADATA.map((space) => ({
      href: `/playgrounds/${space.id}`,
      label: space.title,
    })),
  },
  {
    kind: "workspace",
    label: "References",
    href: "/references",
    description:
      "A reference is a read-oriented specification, implementation detail, or project guide.",
    items: REFERENCE_CATALOG.map(({ href, title }) => ({ href, label: title })),
  },
  {
    kind: "utility",
    label: "Diagrams",
    href: "/diagrams",
    description: "Explore maps of the sandbox architecture and workflows.",
    items: MERMAID_DIAGRAMS.map(({ id, title }) => ({
      href: `/diagrams/${id}`,
      label: title,
    })),
  },
  {
    kind: "workspace",
    label: "Integrations",
    href: "/integrations",
    description:
      "An integration connects to a configured development service for bounded checks.",
    items: INTEGRATION_METADATA.map(({ namespace, name }) => ({
      href: `/integrations/${namespace}`,
      label: name,
    })),
  },
];

export type GlobalNavigationTarget = {
  href: string;
  label: string;
  sections: string[];
};

const navigationTargetsByHref = new Map<string, GlobalNavigationTarget>();

for (const group of NAVIGATION_GROUPS) {
  const targets = [{ href: group.href, label: group.label }, ...group.items];

  for (const target of targets) {
    const existingTarget = navigationTargetsByHref.get(target.href);
    if (existingTarget) {
      if (!existingTarget.sections.includes(group.label)) {
        existingTarget.sections.push(group.label);
      }
      continue;
    }

    navigationTargetsByHref.set(target.href, {
      ...target,
      sections: [group.label],
    });
  }
}

export const GLOBAL_NAVIGATION_TARGETS = [...navigationTargetsByHref.values()];
