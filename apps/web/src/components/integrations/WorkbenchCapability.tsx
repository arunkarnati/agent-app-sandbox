"use client";

import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";
import { CapabilityInventory } from "@/components/shared/CapabilityInventory";
import { HealthCheckList } from "@/components/shared/HealthCheckList";
import { ServiceRunInspector } from "@/components/integrations/ServiceRunInspector";
import type { CapabilitySummary } from "@/lib/integrations/capabilitySummary";
import type { HealthCheck } from "@/lib/services/healthCheck";
import type { WorkbenchCapabilityId } from "@/lib/integrations/workbenchCapabilities";
import type { ServiceRunInspectorProps } from "@/components/integrations/ServiceRunInspector";

const EnabledCapabilitiesContext = createContext<ReadonlySet<WorkbenchCapabilityId>>(
  new Set(),
);

export function WorkbenchCapabilityProvider({
  enabled,
  children,
}: {
  enabled: readonly WorkbenchCapabilityId[];
  children: ReactNode;
}) {
  const enabledCapabilities = useMemo(() => new Set(enabled), [enabled]);

  return (
    <EnabledCapabilitiesContext.Provider value={enabledCapabilities}>
      {children}
    </EnabledCapabilitiesContext.Provider>
  );
}

interface WorkbenchCapabilityPropsMap {
  "health-checks": {
    label: string;
    checks: HealthCheck[];
    heading?: string;
  };
  "capability-inventory": {
    capabilities: CapabilitySummary[];
  };
  "run-inspector": ServiceRunInspectorProps;
}

type WorkbenchCapabilityProps = {
  [Id in WorkbenchCapabilityId]: {
    id: Id;
    props: WorkbenchCapabilityPropsMap[Id];
  };
}[WorkbenchCapabilityId];

export function WorkbenchCapability(props: WorkbenchCapabilityProps) {
  const enabledCapabilities = useContext(EnabledCapabilitiesContext);
  if (!enabledCapabilities.has(props.id)) {
    return null;
  }

  switch (props.id) {
    case "health-checks":
      return <HealthCheckList {...props.props} />;
    case "capability-inventory":
      return <CapabilityInventory {...props.props} />;
    case "run-inspector":
      return <ServiceRunInspector {...props.props} />;
    default:
      return null;
  }
}
