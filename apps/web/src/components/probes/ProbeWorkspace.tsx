"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ServiceDependencyControls } from "@/components/services/ServiceDependencyControls";
import { RelatedPages } from "@/components/navigation/RelatedPages";
import { ProbeTabs } from "@/components/shared/ProbeTabs";
import { AgentApiDeveloperTools } from "@/components/integrations/AgentApiDeveloperTools";
import { PurposeDisclosure } from "@/components/workspace/PurposeDisclosure";
import { getRelatedPages } from "@/components/navigation/relatedPageCatalog";
import { getProbeDefinitionForId } from "@/lib/probes/probeCatalog";
import {
  OPEN_A2UI_DEVELOPER_TOOLS_EVENT,
  type OpenA2UIDeveloperToolsEvent,
} from "@/lib/a2ui/developerToolHandoff";
import type { ServiceId } from "@/lib/services/serviceCatalog";
import { ProbeA2UICatalogTab } from "@/components/probes/ProbeA2UICatalogTab";

type ProbeWorkspaceProps = {
  children: ReactNode;
  guidance?: ReactNode;
  probeId: string;
  serviceDependencies?: readonly ServiceId[];
};

export function ProbeWorkspace({
  children,
  guidance,
  probeId,
  serviceDependencies = [],
}: ProbeWorkspaceProps) {
  const probe = getProbeDefinitionForId(probeId);
  if (!probe) {
    throw new Error(`Probe ${probeId} is missing from the probe catalog.`);
  }
  const relatedPages = getRelatedPages("probe", probeId);
  const hasA2UITools = probe.category === "a2ui" || probe.a2uiCatalog === true;
  const [selectedTabId, setSelectedTabId] = useState("workspace");
  const tabs = [
    { id: "workspace", label: "Workspace", content: children },
    ...(hasA2UITools
      ? [
          {
            id: "a2ui-catalog",
            label: "A2UI catalog",
            content: <ProbeA2UICatalogTab probeId={probeId} />,
          },
          {
            id: "a2ui-tools",
            label: "A2UI tools",
            content: <AgentApiDeveloperTools />,
          },
        ]
      : []),
    ...(guidance || serviceDependencies.length > 0 || relatedPages.length > 0
      ? [
          {
            id: "guidance",
            label: "Guidance",
            content: (
              <div className="space-y-4">
                {guidance}
                {serviceDependencies.length > 0 ? (
                  <ServiceDependencyControls
                    dependencies={serviceDependencies.map((serviceId) => ({
                      serviceId,
                    }))}
                  />
                ) : null}
                <RelatedPages links={relatedPages} />
              </div>
            ),
          },
        ]
      : []),
  ];

  useEffect(() => {
    function openA2UITools(event: Event) {
      if (!hasA2UITools) return;
      const request = event as OpenA2UIDeveloperToolsEvent;
      setSelectedTabId("a2ui-tools");
      request.detail.handled = true;
    }

    window.addEventListener(OPEN_A2UI_DEVELOPER_TOOLS_EVENT, openA2UITools);
    return () =>
      window.removeEventListener(OPEN_A2UI_DEVELOPER_TOOLS_EVENT, openA2UITools);
  }, [hasA2UITools]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <PurposeDisclosure
        description={probe.description}
        longDescription={probe.longDescription}
      />
      <ProbeTabs
        idPrefix={`${probeId}-workspace`}
        label="Probe workspace panels"
        tabs={tabs}
        selectedTabId={selectedTabId}
        onSelectedTabIdChange={setSelectedTabId}
      />
    </div>
  );
}
