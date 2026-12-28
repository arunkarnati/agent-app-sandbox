"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { HealthCheckList } from "@/components/shared/HealthCheckList";
import { SERVICE_CATALOG, type ServiceId } from "@/lib/services/serviceCatalog";
import { ServiceActions, ServiceGuideLink } from "./ServiceActions";
import { ServiceStatusBadge } from "./ServiceStatusBadge";
import { useServices } from "./useServices";

type ServiceDependency = {
  serviceId: ServiceId;
  onRecovered?: () => void;
};

export function ServiceDependencyControls({
  dependencies,
}: {
  dependencies: readonly ServiceDependency[];
}) {
  const { data, loadError, pendingService, refreshing, onRefresh, onServiceAction } =
    useServices({ pollWhileTransitioning: false });
  const previousReadiness = useRef(new Map<ServiceId, boolean>());

  useEffect(() => {
    for (const { serviceId, onRecovered } of dependencies) {
      const status = data?.services[serviceId];
      if (!status) continue;

      const ready =
        status.reachable && status.checks.some((check) => check.status === "healthy");
      if (ready && previousReadiness.current.get(serviceId) === false) {
        onRecovered?.();
      }
      previousReadiness.current.set(serviceId, ready);
    }
  }, [data, dependencies]);

  const services = SERVICE_CATALOG.filter((service) =>
    dependencies.some(({ serviceId }) => serviceId === service.id),
  );
  if (services.length === 0) return null;

  return (
    <section
      aria-label="Required services"
      className="shrink-0 rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Required services</h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Start the services required for this workflow here. Controls manage local
            development processes; externally started services must be stopped where
            they were launched.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing || Boolean(pendingService)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          {refreshing ? "Checking…" : "Refresh status"}
        </button>
      </div>
      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        {services.map((service) => {
          const status = data?.services[service.id];
          return (
            <div
              key={service.id}
              className="min-w-0 rounded-lg border border-slate-200 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-slate-900">{service.name}</h3>
                <ServiceStatusBadge status={status} />
              </div>
              <Link
                href={service.endpointHref}
                target={service.endpointTarget}
                rel="noopener noreferrer"
                className="mt-1 block break-all font-mono text-xs text-indigo-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {service.endpoint}
              </Link>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ServiceActions
                  service={service}
                  status={status}
                  pendingService={pendingService}
                  onAction={onServiceAction}
                />
                <ServiceGuideLink service={service} />
              </div>
              {status?.checks.length ? (
                <details className="mt-3 text-xs text-slate-700">
                  <summary className="cursor-pointer font-medium">
                    Health and readiness
                    {status.checks.some((check) => check.status !== "healthy")
                      ? " · needs attention"
                      : " · healthy"}
                  </summary>
                  <HealthCheckList
                    label={`${service.name} health checks`}
                    checks={status.checks}
                  />
                </details>
              ) : null}
              {status?.error ? (
                <p role="alert" className="mt-2 text-xs text-rose-700">
                  {status.error}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      {loadError ? (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {loadError}
        </p>
      ) : null}
    </section>
  );
}
