import Link from "next/link";
import type { ServiceDefinition } from "@/lib/services/serviceCatalog";
import type { ServiceState } from "@/lib/services/types";
import { getServiceActionState } from "@/lib/services/serviceActionState";

export function ServiceActions({
  service,
  status,
  pendingService,
  onAction,
}: {
  service: ServiceDefinition;
  status?: ServiceState;
  pendingService?: string;
  onAction: (serviceId: string, action: "start" | "stop") => void;
}) {
  const { canStart, canStop, startLabel } = getServiceActionState(service, status);

  return (
    <>
      <button
        type="button"
        aria-label={`Start ${service.name}`}
        disabled={!canStart || Boolean(pendingService)}
        onClick={() => onAction(service.id, "start")}
        className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
      >
        {pendingService === service.id ? "Working…" : startLabel}
      </button>
      <button
        type="button"
        aria-label={`Stop ${service.name}`}
        disabled={!canStop || Boolean(pendingService)}
        onClick={() => onAction(service.id, "stop")}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Stop
      </button>
    </>
  );
}

export function ServiceGuideLink({ service }: { service: ServiceDefinition }) {
  return (
    <Link
      href={`/service-guides/${service.id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 hover:underline"
    >
      Open service guide
    </Link>
  );
}
