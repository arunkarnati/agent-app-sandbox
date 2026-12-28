import Link from "next/link";
import type { ReactNode } from "react";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { integrationCatalog } from "@/components/integrations/integrationCatalog";
import { INTEGRATION_DIRECTORY_DESCRIPTION } from "@/components/integrations/integrationMetadata";

export interface IntegrationWorkbenchShellProps {
  children: ReactNode;
  activeIntegrationNamespace?: string;
}

export function IntegrationWorkbenchShell({
  children,
  activeIntegrationNamespace,
}: IntegrationWorkbenchShellProps) {
  const activeIntegration = integrationCatalog.find(
    (integration) => integration.namespace === activeIntegrationNamespace,
  );

  return (
    <main className="min-h-full bg-slate-50 px-6 py-8 text-slate-950 sm:px-10 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <WorkspaceHeader
          eyebrow="Service workbench"
          title={activeIntegration?.name ?? "Integrations"}
          description={
            activeIntegration?.description ?? INTEGRATION_DIRECTORY_DESCRIPTION
          }
        ></WorkspaceHeader>
        <nav aria-label="Service integrations" className="mt-6 flex flex-wrap gap-2">
          <Link
            href="/integrations"
            aria-current={activeIntegrationNamespace ? undefined : "page"}
            className={`rounded-lg border px-3 py-2 text-sm font-medium ${
              activeIntegrationNamespace
                ? "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-800"
                : "border-indigo-200 bg-indigo-50 text-indigo-800"
            }`}
          >
            All integrations
          </Link>
          {integrationCatalog.map((integration) => {
            const isActive = integration.namespace === activeIntegrationNamespace;
            return (
              <Link
                key={integration.namespace}
                href={`/integrations/${integration.namespace}`}
                aria-current={isActive ? "page" : undefined}
                className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                  isActive
                    ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                    : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-800"
                }`}
              >
                {integration.name}
              </Link>
            );
          })}
        </nav>
        {children}
      </div>
    </main>
  );
}
