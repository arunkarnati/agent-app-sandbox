import { ProbeTabs } from "@/components/shared/ProbeTabs";
import {
  SavedTemplateGuidance,
  SavedTemplateProbe,
} from "@/components/probes/SavedTemplateProbe";
import { TemplateHydrationProbe } from "@/components/probes/TemplateHydrationProbe";
import { TemplateCacheDiagnosticsTab } from "@/components/probes/TemplateCacheDiagnostics";

export function A2UITemplateCacheProbe() {
  return (
    <ProbeTabs
      idPrefix="a2ui-template-cache-workflow"
      label="A2UI template workflows"
      defaultTabId="reuse"
      mountActiveOnly
      tabs={[
        {
          id: "reuse",
          label: "Reuse from process cache",
          content: <TemplateHydrationProbe />,
        },
        {
          id: "save",
          label: "Save reusable structure",
          content: <SavedTemplateProbe />,
        },
        {
          id: "cache-diagnostics",
          label: "Cache details",
          content: <TemplateCacheDiagnosticsTab />,
        },
      ]}
    />
  );
}

export function A2UITemplateCacheGuidance() {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-slate-600">
        Both tabs use this probe's shared chat session. The first shows generated or
        backend-authored structures cached in Agent API memory and loaded with fresh
        records. The second saves reusable structure in the local database; hydration
        data stays separate. The Agent API must be running.
      </p>
      <SavedTemplateGuidance />
    </div>
  );
}
