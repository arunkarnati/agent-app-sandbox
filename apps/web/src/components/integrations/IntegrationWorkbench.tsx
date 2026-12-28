import Link from "next/link";
import { IntegrationWorkbenchShell } from "@/components/integrations/IntegrationWorkbenchShell";
import { RelatedPages } from "@/components/navigation/RelatedPages";
import { getRelatedPages } from "@/components/navigation/relatedPageCatalog";
import { WorkbenchCapabilityProvider } from "@/components/integrations/WorkbenchCapability";
import type { IntegrationDefinition } from "@/components/integrations/integrationCatalog";
import { integrationCatalog } from "@/components/integrations/integrationCatalog";
import {
  CONNECTION_PROTOCOLS,
  CONNECTION_TRANSPORTS,
} from "@/lib/integrations/connectionCatalog";
import { WORKBENCH_CAPABILITY_CATALOG } from "@/lib/integrations/workbenchCapabilities";

interface IntegrationWorkbenchProps {
  integration?: IntegrationDefinition;
}

export function IntegrationWorkbench({ integration }: IntegrationWorkbenchProps) {
  if (integration) {
    const Workbench = integration.Workbench;
    return (
      <IntegrationWorkbenchShell activeIntegrationNamespace={integration.namespace}>
        <WorkbenchCapabilityProvider enabled={integration.uiCapabilities}>
          <Workbench />
        </WorkbenchCapabilityProvider>
        <div className="mt-6">
          <RelatedPages links={getRelatedPages("integration", integration.namespace)} />
        </div>
      </IntegrationWorkbenchShell>
    );
  }

  return (
    <IntegrationWorkbenchShell>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">Service workbenches</h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {integrationCatalog.map((item) => (
            <li key={item.namespace}>
              <Link
                href={`/integrations/${item.namespace}`}
                className="block h-full rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-300 hover:shadow"
              >
                <h3 className="font-semibold text-slate-900">{item.name}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {item.description}
                </p>
                <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-500">
                  Transports and protocols
                </p>
                <ul
                  className="mt-2 flex flex-wrap gap-2"
                  aria-label="Transports and protocols"
                >
                  {item.transports.map((transport) => (
                    <li
                      key={`transport:${transport}`}
                      className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs text-indigo-800"
                    >
                      {CONNECTION_TRANSPORTS[transport].label}
                    </li>
                  ))}
                  {item.protocols.map((protocol) => (
                    <li
                      key={`protocol:${protocol}`}
                      className="rounded-full bg-violet-50 px-2.5 py-1 text-xs text-violet-800"
                    >
                      {CONNECTION_PROTOCOLS[protocol].label}
                    </li>
                  ))}
                </ul>
                <ul
                  className="mt-4 flex flex-wrap gap-2"
                  aria-label="Shared UI capabilities"
                >
                  {item.uiCapabilities.map((capability) => (
                    <li
                      key={capability}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
                    >
                      {WORKBENCH_CAPABILITY_CATALOG[capability].label}
                    </li>
                  ))}
                </ul>
                <span className="mt-4 inline-block text-sm font-medium text-indigo-700">
                  Open workbench →
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-8">
          <RelatedPages links={getRelatedPages("index", "integrations")} />
        </div>
      </section>
    </IntegrationWorkbenchShell>
  );
}
