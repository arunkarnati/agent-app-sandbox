import DashboardRefreshControls from "@/components/dashboard/DashboardRefreshControls";
import ServiceCard from "@/components/dashboard/ServiceCard";
import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";
import type { ServiceSnapshot } from "@/lib/services/types";

export type ServicesSectionProps = {
  data?: ServiceSnapshot;
  loadError?: string;
  pendingService?: string;
  refreshing: boolean;
  autoRefreshEnabled: boolean;
  onRefresh: () => void;
  onAutoRefreshChange: (enabled: boolean) => void;
  onServiceAction: (serviceId: string, action: "start" | "stop") => void;
};

function getToolInventory(
  service: (typeof SERVICE_CATALOG)[number],
  data?: ServiceSnapshot,
) {
  if (service.toolInventory === "mcp") return data?.mcpTools;
  if (service.toolInventory) return data?.agentTools;
  return undefined;
}

export default function ServicesSection({
  data,
  loadError,
  pendingService,
  refreshing,
  autoRefreshEnabled,
  onRefresh,
  onAutoRefreshChange,
  onServiceAction,
}: ServicesSectionProps) {
  const servicesUp = data
    ? SERVICE_CATALOG.filter((service) => data.services[service.id]?.reachable).length
    : 0;

  return (
    <section aria-labelledby="services-heading" className="mt-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="services-heading" className="text-xl font-semibold">
            Runtime services
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {data
              ? `${servicesUp} of ${SERVICE_CATALOG.length} runtime service ports accepting connections`
              : "Checking local endpoints…"}
            {data
              ? ` · checked ${new Date(data.checkedAt).toLocaleTimeString()}`
              : null}
          </p>
        </div>
        <DashboardRefreshControls
          refreshing={refreshing}
          autoRefreshEnabled={autoRefreshEnabled}
          onRefresh={onRefresh}
          onAutoRefreshChange={onAutoRefreshChange}
        />
      </div>

      {loadError ? (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {loadError}
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-4">
        {SERVICE_CATALOG.map((service) => (
          <ServiceCard
            key={service.id}
            service={service}
            status={data?.services[service.id]}
            pendingService={pendingService}
            toolInventory={getToolInventory(service, data)}
            onAction={onServiceAction}
          />
        ))}
      </div>
    </section>
  );
}
