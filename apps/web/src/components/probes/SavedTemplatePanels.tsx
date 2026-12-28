import type { ReactNode } from "react";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import type { SavedTemplate } from "@/lib/probes/savedTemplates";

type ProbeSectionProps = { title: string; children: ReactNode };
function ProbeSection({ title, children }: ProbeSectionProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

type LabeledFieldProps = { id: string; label: string; children: ReactNode };
function LabeledField({ id, label, children }: LabeledFieldProps) {
  return (
    <div className="mt-3">
      <label className="block text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

type SaveSurfacePanelProps = {
  currentSurfaceId: string | undefined;
  canSave: boolean;
  isBusy: boolean;
  name: string;
  onNameChange: (name: string) => void;
  onSave: () => void;
};
export function SaveSurfacePanel({
  currentSurfaceId,
  canSave,
  isBusy,
  name,
  onNameChange,
  onSave,
}: SaveSurfacePanelProps) {
  return (
    <ProbeSection title="Save current surface">
      <p className="mt-1 text-sm text-slate-600">
        Ask the chat to create an A2UI v1.0 surface first. Saving keeps its reusable
        layout and binding paths, while leaving the chat's data values out.
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {currentSurfaceId
          ? `Current surface: ${currentSurfaceId}`
          : "Run a prompt that creates an A2UI surface in this probe's chat first."}
      </p>
      {currentSurfaceId && !canSave ? (
        <p role="status" className="mt-2 text-sm text-amber-800">
          This surface has a mixed or unsupported protocol and cannot be saved.
        </p>
      ) : null}
      <LabeledField id="saved-template-name" label="Template name">
        <input
          id="saved-template-name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          maxLength={100}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </LabeledField>
      <button
        type="button"
        disabled={isBusy || !canSave || !name.trim()}
        onClick={onSave}
        className="mt-3 rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        Save template structure
      </button>
    </ProbeSection>
  );
}

type SnapshotEditorPanelProps = {
  hasCurrentSurface: boolean;
  snapshotJson: string;
  error: string | undefined;
  status: string | undefined;
  onSnapshotJsonChange: (value: string) => void;
  onLoadCurrentSnapshot: () => void;
  onRenderSnapshot: () => void;
};

export function SnapshotEditorPanel({
  hasCurrentSurface,
  snapshotJson,
  error,
  status,
  onSnapshotJsonChange,
  onLoadCurrentSnapshot,
  onRenderSnapshot,
}: SnapshotEditorPanelProps) {
  return (
    <ProbeSection title="Edit a current surface snapshot">
      <p className="mt-1 text-sm text-slate-600">
        Load the exact current rendered state as one complete A2UI snapshot, edit its
        JSON, and render the result in the preview. Update history is not shown. Edits
        stay in this browser session and are not saved as templates.
      </p>
      <label
        className="mt-3 block text-sm font-medium text-slate-700"
        htmlFor="current-surface-snapshot-json"
      >
        Editable current rendered A2UI snapshot JSON
      </label>
      <textarea
        id="current-surface-snapshot-json"
        value={snapshotJson}
        onChange={(event) => onSnapshotJsonChange(event.target.value)}
        rows={12}
        spellCheck={false}
        className="mt-1 w-full rounded-md border border-slate-300 bg-slate-950 px-3 py-2 font-mono text-xs leading-5 text-slate-100"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!hasCurrentSurface}
          onClick={onLoadCurrentSnapshot}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Load current rendered snapshot
        </button>
        <button
          type="button"
          onClick={onRenderSnapshot}
          className="rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-800"
        >
          Render edited snapshot
        </button>
      </div>
      <TemplateActionFeedback error={error} status={status} />
    </ProbeSection>
  );
}

type RenderTemplatePanelProps = {
  templates: SavedTemplate[];
  selectedTemplateId: string;
  selectedTemplate: SavedTemplate | undefined;
  hydrationJson: string;
  suggestedHydration: string;
  hasCurrentSurfaceData: boolean;
  loadingTemplates: boolean;
  isBusy: boolean;
  error: string | undefined;
  status: string | undefined;
  onTemplateChange: (templateId: string) => void;
  onHydrationChange: (value: string) => void;
  onRender: () => void;
};
export function RenderTemplatePanel({
  templates,
  selectedTemplateId,
  selectedTemplate,
  hydrationJson,
  suggestedHydration,
  hasCurrentSurfaceData,
  loadingTemplates,
  isBusy,
  error,
  status,
  onTemplateChange,
  onHydrationChange,
  onRender,
}: RenderTemplatePanelProps) {
  return (
    <ProbeSection title="Render saved structure">
      <LabeledField id="saved-template-select" label="Saved template">
        <select
          id="saved-template-select"
          value={selectedTemplateId}
          onChange={(event) => onTemplateChange(event.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">
            {loadingTemplates ? "Loading templates…" : "Select a template"}
          </option>
          {templates.map((template) => (
            <option key={template.templateId} value={template.templateId}>
              {template.name} · {template.protocolVersion}
            </option>
          ))}
        </select>
      </LabeledField>
      {!loadingTemplates && templates.length === 0 ? (
        <p role="status" className="mt-2 text-sm text-slate-600">
          No templates are available. Check that the Agent API is running and refresh
          this page.
        </p>
      ) : null}
      {selectedTemplate ? <TemplateDetails template={selectedTemplate} /> : null}
      <LabeledField id="saved-template-data" label="Hydration data (JSON)">
        <textarea
          id="saved-template-data"
          value={hydrationJson}
          onChange={(event) => onHydrationChange(event.target.value)}
          rows={8}
          spellCheck={false}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
        />
      </LabeledField>
      <button
        type="button"
        disabled={!hasCurrentSurfaceData}
        onClick={() => onHydrationChange(suggestedHydration)}
        className="mt-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Copy current chat surface data
      </button>
      <button
        type="button"
        disabled={isBusy || !selectedTemplate}
        onClick={onRender}
        className="mt-3 rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        Render / redraw surface
      </button>
      <TemplateActionFeedback error={error} status={status} />
    </ProbeSection>
  );
}

function TemplateDetails({ template }: { template: SavedTemplate }) {
  return (
    <div className="mt-3 rounded-md bg-slate-50 p-3 text-xs text-slate-600">
      <p>Catalog: {template.catalogId}</p>
      <p className="mt-1">
        Required bindings: {template.requiredDataPaths.join(", ") || "none"}
      </p>
    </div>
  );
}

type TemplateActionFeedbackProps = {
  error: string | undefined;
  status: string | undefined;
};
function TemplateActionFeedback({ error, status }: TemplateActionFeedbackProps) {
  if (error) {
    return (
      <p role="alert" className="mt-3 text-sm text-rose-700">
        {error}
      </p>
    );
  }
  if (status) {
    return (
      <p role="status" className="mt-3 text-sm text-emerald-800">
        {status}
      </p>
    );
  }
  return null;
}

type SavedTemplatePreviewProps = {
  operations: A2UIOperation[] | undefined;
  surfaceId: string;
};
export function SavedTemplatePreview({
  operations,
  surfaceId,
}: SavedTemplatePreviewProps) {
  return (
    <div className="flex min-h-[360px] min-w-0 flex-col">
      <h2 className="mb-3 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Surface preview · inspect the rendered result
      </h2>
      {operations && surfaceId ? (
        <GeneratedSurfacePreview operations={operations} surfaceId={surfaceId} />
      ) : (
        <div className="flex min-h-[320px] flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">
          Render an edited snapshot or saved template to inspect the resulting A2UI
          surface here.
        </div>
      )}
    </div>
  );
}
