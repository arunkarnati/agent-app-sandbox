"use client";

import { Inspector } from "@/components/inspector/Inspector";
import DashboardArchitectureSection from "@/components/dashboard/DashboardArchitectureSection";
import { DashboardSpaceDirectory } from "@/components/dashboard/DashboardSpaceDirectory";
import ServicesSection from "@/components/dashboard/ServicesSection";
import { ReplayMessageSourceProvider } from "@/lib/a2ui/replay/replayMessageSource";
import { useServices } from "@/components/services/useServices";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { WORKSPACE_PURPOSE_CATALOG } from "@/lib/workspace/workspacePurposeCatalog";

export default function ServiceDashboard() {
  const services = useServices();

  return (
    <ReplayMessageSourceProvider>
      <main className="flex h-full min-h-0 flex-row overflow-hidden bg-slate-50 text-slate-950">
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-6 py-10 sm:px-10">
          <div className="mx-auto max-w-7xl">
            <WorkspaceHeader
              eyebrow="Local development control room"
              title="Agent Stack Sandbox"
              description={WORKSPACE_PURPOSE_CATALOG.dashboard}
            ></WorkspaceHeader>

            <DashboardSpaceDirectory />

            <ServicesSection {...services} />

            <DashboardArchitectureSection />

            <footer className="mt-8 flex flex-wrap justify-between gap-3 text-xs text-slate-500">
              <span>
                Service controls work in local development and only manage processes
                started here.
              </span>
              <span>
                Readiness checks GOOGLE_API_KEY configuration; Gemini connectivity is
                not tested.
              </span>
            </footer>
          </div>
        </div>
        <Inspector panelSet="general" />
      </main>
    </ReplayMessageSourceProvider>
  );
}
