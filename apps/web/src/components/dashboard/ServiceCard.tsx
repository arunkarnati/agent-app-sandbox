import Link from "next/link";
import type { ReactNode } from "react";
import { HealthCheckList } from "@/components/shared/HealthCheckList";
import type { ServiceDefinition } from "@/lib/services/serviceCatalog";
import ToolInventory from "./ToolInventory";
import { ServiceActions, ServiceGuideLink } from "@/components/services/ServiceActions";
import { ServiceStatusBadge } from "@/components/services/ServiceStatusBadge";
import type { ServiceState, ToolInventoryData } from "@/lib/services/types";

function getToolInventoryTitle(
  inventory: NonNullable<ServiceDefinition["toolInventory"]>,
) {
  if (inventory === "mcp") return "MCP tools";
  return "Agent API tools";
}

export default function ServiceCard({
  service,
  status,
  pendingService,
  toolInventory,
  onAction,
}: {
  service: ServiceDefinition;
  status?: ServiceState;
  pendingService?: string;
  toolInventory?: ToolInventoryData;
  onAction: (serviceId: string, action: "start" | "stop") => void;
}) {
  return (
    <article
      id={`service-${service.id}`}
      aria-labelledby={`${service.id}-heading`}
      tabIndex={0}
      className="flex min-w-0 max-h-[min(40dvh,32rem)] flex-col overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
    >
      <div className="min-w-0">
        <h3 id={`${service.id}-heading`} className="text-lg font-semibold">
          {service.name}
        </h3>
        <div className="mt-2">
          <ServiceStatusBadge status={status} />
        </div>
        <p className="mt-1 min-h-10 text-sm leading-5 text-slate-600">
          {service.description}
        </p>
      </div>

      <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm">
        <DescriptionItem label="Endpoint">
          {service.id === "mcp-inspector" ? (
            <span className="break-all font-mono text-xs">{service.endpoint}</span>
          ) : (
            <Link
              href={service.endpointHref}
              target={service.endpointTarget}
              className="break-all font-mono text-xs text-indigo-700 hover:underline"
            >
              {service.endpoint}
            </Link>
          )}
        </DescriptionItem>
        <DescriptionItem label="Protocol">{service.protocol}</DescriptionItem>
        <DescriptionItem label="Connects to">
          {service.consumes.length ? service.consumes.join(" · ") : "Browser clients"}
        </DescriptionItem>
        {status?.pid ? (
          <DescriptionItem label="Process">
            <span className="font-mono text-xs">PID {status.pid}</span>
          </DescriptionItem>
        ) : null}
      </dl>

      {status?.checks.length ? (
        <HealthCheckList
          label={`${service.name} health checks`}
          heading="Health and readiness"
          checks={status.checks}
        />
      ) : null}

      {service.launchable ? (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <ServiceActions
            service={service}
            status={status}
            pendingService={pendingService}
            onAction={onAction}
          />
          <ServiceGuideLink service={service} />
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            Start this dashboard with <code>make web</code>.
          </p>
          <ServiceGuideLink service={service} />
        </div>
      )}

      {service.toolInventory ? (
        <ToolInventory
          title={getToolInventoryTitle(service.toolInventory)}
          tools={toolInventory?.tools ?? []}
          error={toolInventory?.error}
        />
      ) : null}

      {status?.logs.length ? (
        <details className="mt-4 rounded-lg bg-slate-950 p-3 text-slate-100">
          <summary className="cursor-pointer text-xs font-medium">
            Recent process output
          </summary>
          <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-4">
            {status.logs.join("\n")}
          </pre>
        </details>
      ) : null}
      {!status?.logs.length && status?.error ? (
        <p className="mt-3 text-xs text-rose-700">{status.error}</p>
      ) : null}
    </article>
  );
}

function DescriptionItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-slate-700">{children}</dd>
    </div>
  );
}
