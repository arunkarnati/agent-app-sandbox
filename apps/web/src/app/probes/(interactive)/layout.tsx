import type { ReactNode } from "react";
import { Inspector } from "@/components/inspector/Inspector";
import { ProbeChatSidebar } from "@/components/probes/ProbeChatSidebar";
import { ProbeSessionScope } from "@/components/probes/ProbeSessionScope";

export default function ProbeLayout({ children }: { children: ReactNode }) {
  return (
    <ProbeSessionScope>
      <main className="flex h-full min-h-0 flex-row overflow-hidden bg-slate-50 text-slate-950">
        <Inspector />
        <div className="mx-auto flex h-full min-h-0 min-w-0 w-full max-w-6xl flex-1 flex-col overflow-hidden px-6 pb-4 pt-3 sm:px-10 sm:pt-4">
          {children}
        </div>

        {/* Shared controls use the active probe's isolated chat session. */}
        <ProbeChatSidebar />
      </main>
    </ProbeSessionScope>
  );
}
