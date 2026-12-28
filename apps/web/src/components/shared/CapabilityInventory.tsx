import type { CapabilitySummary } from "@/lib/integrations/capabilitySummary";

export function CapabilityInventory({
  capabilities,
}: {
  capabilities: CapabilitySummary[];
}) {
  return (
    <section aria-label="Discovered capabilities">
      <h3 className="mb-3 text-sm font-semibold text-slate-800">
        Discovered capabilities
      </h3>
      {capabilities.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {capabilities.map((capability) => (
            <li
              key={`${capability.kind}:${capability.name}`}
              className="rounded-lg border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-medium text-slate-900">{capability.name}</h4>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                  {capability.kind}
                </span>
              </div>
              {capability.description ? (
                <p className="mt-2 text-sm leading-5 text-slate-600">
                  {capability.description}
                </p>
              ) : null}
              <p className="mt-3 text-xs text-slate-600">
                {capability.registered ? "Registered" : "Not registered"}
                {" · "}
                {capability.available ? "Available" : "Unavailable"}
              </p>
              {!capability.available && capability.availabilityDetail ? (
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {capability.availabilityDetail}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {capabilities.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
          No capabilities were discovered.
        </p>
      )}
    </section>
  );
}
