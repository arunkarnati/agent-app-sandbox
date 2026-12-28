import type { HealthCheck, HealthCheckStatus } from "@/lib/services/healthCheck";

const HEALTH_CHECK_STYLES: Record<HealthCheckStatus, string> = {
  healthy: "bg-emerald-100 text-emerald-800",
  unhealthy: "bg-rose-100 text-rose-800",
  unavailable: "bg-slate-200 text-slate-700",
  not_configured: "bg-amber-100 text-amber-800",
};

function healthCheckLabel(status: HealthCheckStatus): string {
  switch (status) {
    case "healthy":
      return "Healthy";
    case "unhealthy":
      return "Unhealthy";
    case "not_configured":
      return "Not configured";
    case "unavailable":
      return "Unavailable";
  }
}

export function HealthCheckList({
  label,
  checks,
  heading,
}: {
  label: string;
  checks: HealthCheck[];
  heading?: string;
}) {
  return (
    <section aria-label={label} className="mt-4 rounded-xl bg-slate-50 p-3">
      {heading ? (
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          {heading}
        </h4>
      ) : null}
      <ul className={heading ? "mt-3 space-y-3" : "space-y-3"}>
        {checks.map((check) => (
          <li key={check.name} className="text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">{check.name}</span>
              <span
                className={`rounded-full px-2 py-0.5 font-medium ${HEALTH_CHECK_STYLES[check.status]}`}
              >
                {healthCheckLabel(check.status)}
              </span>
            </div>
            <p className="mt-1 leading-5 text-slate-600">{check.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
