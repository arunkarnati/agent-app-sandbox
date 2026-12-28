import type { ServiceState } from "@/lib/services/types";
import { getServiceStatusLabel } from "@/lib/services/serviceStatus";

const STYLES: Record<ServiceState["state"], string> = {
  starting: "bg-amber-100 text-amber-800",
  running: "bg-emerald-100 text-emerald-800",
  stopping: "bg-amber-100 text-amber-800",
  stopped: "bg-slate-100 text-slate-700",
  error: "bg-rose-100 text-rose-800",
  external: "bg-sky-100 text-sky-800",
};

export function ServiceStatusBadge({ status }: { status?: ServiceState }) {
  return (
    <span
      role="status"
      className={`inline-flex max-w-full rounded-full px-2.5 py-1 text-xs font-medium ${status ? STYLES[status.state] : "bg-slate-100 text-slate-700"}`}
    >
      {getServiceStatusLabel(status)}
    </span>
  );
}
