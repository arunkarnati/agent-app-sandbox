"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAgent } from "@copilotkit/react-core/v2";
import {
  RenderTemplatePanel,
  SaveSurfacePanel,
  SavedTemplatePreview,
  SnapshotEditorPanel,
} from "@/components/probes/SavedTemplatePanels";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import {
  collectHydrationData,
  createExampleHydration,
  isRecord,
} from "@/components/probes/savedTemplateProbeData";
import { CurrentRenderedA2UISnapshot } from "@/components/probes/CurrentRenderedA2UISnapshot";
import { getLatestA2UISurfaceOperations } from "@/lib/a2ui/a2uiMessages";
import { getA2UIProtocolForOperations } from "@/lib/a2ui/a2uiProtocol";
import {
  getA2UISurfaceId,
  parseRenderableA2UISnapshot,
  parseSnapshotJson,
} from "@/lib/a2ui/snapshotOperations";
import {
  loadSavedTemplates,
  renderSavedTemplate,
  saveCurrentSurfaceTemplate,
  type SavedTemplate,
} from "@/lib/probes/savedTemplates";

export function SavedTemplateProbe() {
  const { agent } = useAgent();
  const currentOperations = getLatestA2UISurfaceOperations(agent.messages);
  const currentSurfaceId = getA2UISurfaceId(currentOperations ?? []);
  const [currentSnapshotJson, setCurrentSnapshotJson] = useState<string>();
  const currentRenderedOperations = useMemo(
    () => (currentSnapshotJson ? parseSnapshotJson(currentSnapshotJson) : undefined),
    [currentSnapshotJson],
  );
  const currentProtocol = currentRenderedOperations
    ? getA2UIProtocolForOperations(currentRenderedOperations)?.version
    : undefined;
  const [templates, setTemplates] = useState<SavedTemplate[]>([]);
  const [name, setName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [hydrationJson, setHydrationJson] = useState("{}\n");
  const [snapshotJson, setSnapshotJson] = useState("");
  const [renderedOperations, setRenderedOperations] = useState<A2UIOperation[]>();
  const [renderedSurfaceId, setRenderedSurfaceId] = useState("");
  const [snapshotError, setSnapshotError] = useState<string>();
  const [snapshotStatus, setSnapshotStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const onCurrentSnapshotChange = useCallback(
    (nextSnapshotJson: string | undefined) => {
      setCurrentSnapshotJson((current) =>
        current === nextSnapshotJson ? current : nextSnapshotJson,
      );
    },
    [],
  );
  const selectedTemplate = templates.find(
    (template) => template.templateId === selectedTemplateId,
  );
  const canSaveCurrentSurface =
    Boolean(currentRenderedOperations?.length) && currentProtocol === "1.0";
  const currentHydrationData = useMemo(
    () => collectHydrationData(currentRenderedOperations),
    [currentRenderedOperations],
  );
  const suggestedHydration = JSON.stringify(currentHydrationData, null, 2);
  const hasCurrentSurfaceData = Object.keys(currentHydrationData).length > 0;

  const refreshTemplates = useCallback(
    async (preferredTemplateId?: string) => {
      setLoadingTemplates(true);
      try {
        const nextTemplates = await loadSavedTemplates();
        const nextSelectedTemplate =
          nextTemplates.find(
            (template) => template.templateId === preferredTemplateId,
          ) ??
          nextTemplates.find(
            (template) => template.templateId === selectedTemplateId,
          ) ??
          nextTemplates[0];
        setTemplates(nextTemplates);
        setSelectedTemplateId(nextSelectedTemplate?.templateId ?? "");
        if (
          nextSelectedTemplate &&
          nextSelectedTemplate.templateId !== selectedTemplateId
        ) {
          setHydrationJson(createExampleHydration(nextSelectedTemplate));
        }
      } finally {
        setLoadingTemplates(false);
      }
    },
    [selectedTemplateId],
  );

  useEffect(() => {
    // This effect syncs its initial state with the persisted backend list.
    // oxlint-disable-next-line react/set-state-in-effect
    void refreshTemplates().catch((loadError: unknown) => {
      setError(
        loadError instanceof Error ? loadError.message : "Could not load templates.",
      );
    });
  }, [refreshTemplates]);

  async function saveCurrentSurface() {
    if (!currentRenderedOperations?.length) {
      setError("Run a prompt that creates an A2UI surface before saving.");
      return;
    }
    if (currentProtocol !== "1.0") {
      setError("Saved-template persistence supports only A2UI v1.0 surfaces.");
      return;
    }

    setBusy(true);
    setError(undefined);
    setStatus(undefined);
    try {
      const savedTemplate = await saveCurrentSurfaceTemplate(
        name,
        currentRenderedOperations,
      );
      await refreshTemplates(savedTemplate.templateId);
      setName("");
      setStatus(
        `Saved ${savedTemplate.name}. Review its required bindings, edit the sample data, then render it in the preview.`,
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save the surface.",
      );
    } finally {
      setBusy(false);
    }
  }

  function loadCurrentSnapshot() {
    if (!currentSnapshotJson) {
      setSnapshotError("Run a prompt that creates an A2UI surface before loading it.");
      setSnapshotStatus(undefined);
      return;
    }

    setSnapshotJson(currentSnapshotJson);
    setSnapshotError(undefined);
    setSnapshotStatus(
      "Loaded the exact current rendered state as one editable snapshot.",
    );
  }

  function renderEditedSnapshot() {
    setSnapshotError(undefined);
    setSnapshotStatus(undefined);

    try {
      const snapshot = parseRenderableA2UISnapshot(snapshotJson);
      setRenderedOperations(snapshot.operations);
      setRenderedSurfaceId(snapshot.surfaceId);
      setSnapshotStatus("Rendered the edited snapshot in the sandbox preview.");
    } catch (cause) {
      setSnapshotError(
        cause instanceof Error ? cause.message : "Could not render the A2UI snapshot.",
      );
    }
  }

  async function handleRenderSavedTemplate() {
    if (!selectedTemplate) {
      return;
    }
    setBusy(true);
    setError(undefined);
    setStatus(undefined);
    try {
      const hydrationData: unknown = JSON.parse(hydrationJson);
      if (!isRecord(hydrationData)) {
        throw new Error("Hydration data must be a JSON object.");
      }
      const result = await renderSavedTemplate(
        selectedTemplate.templateId,
        hydrationData,
      );
      const surfaceId = getA2UISurfaceId(result.operations);
      if (!surfaceId) {
        throw new Error("The rendered surface has no surface ID.");
      }
      setRenderedOperations(result.operations);
      setRenderedSurfaceId(surfaceId);
      setStatus(`Rendered ${selectedTemplate.name} with separate hydration data.`);
    } catch (renderError) {
      setError(
        renderError instanceof Error
          ? renderError.message
          : "Could not render the template.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleTemplateChange(templateId: string) {
    setSelectedTemplateId(templateId);
    const nextTemplate = templates.find(
      (template) => template.templateId === templateId,
    );
    if (nextTemplate) {
      setHydrationJson(createExampleHydration(nextTemplate));
    }
  }

  return (
    <section
      aria-labelledby="saved-template-title"
      className="flex h-full min-h-0 flex-col"
    >
      {currentSurfaceId ? (
        <CurrentRenderedA2UISnapshot
          key={currentSurfaceId}
          messages={agent.messages}
          surfaceId={currentSurfaceId}
          onSnapshotChange={onCurrentSnapshotChange}
        />
      ) : null}
      <header className="shrink-0 border-b border-slate-200 pb-4">
        <h1 id="saved-template-title" className="text-2xl font-semibold">
          Save reusable structure
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Saved structures and required binding paths live in the local database and
          persist across Agent API restarts. Hydration values are supplied separately
          when you render a saved template.
        </p>
      </header>
      <div className="grid min-h-0 flex-1 gap-4 overflow-hidden py-4 xl:grid-cols-2">
        <div className="min-h-0 overflow-y-auto pr-2">
          <div className="space-y-4">
            <SaveSurfacePanel
              currentSurfaceId={currentSurfaceId}
              canSave={canSaveCurrentSurface}
              isBusy={busy}
              name={name}
              onNameChange={setName}
              onSave={() => void saveCurrentSurface()}
            />
            <SnapshotEditorPanel
              hasCurrentSurface={Boolean(currentSnapshotJson)}
              snapshotJson={snapshotJson}
              error={snapshotError}
              status={snapshotStatus}
              onSnapshotJsonChange={setSnapshotJson}
              onLoadCurrentSnapshot={loadCurrentSnapshot}
              onRenderSnapshot={renderEditedSnapshot}
            />
            <RenderTemplatePanel
              templates={templates}
              selectedTemplateId={selectedTemplateId}
              selectedTemplate={selectedTemplate}
              hydrationJson={hydrationJson}
              suggestedHydration={suggestedHydration}
              hasCurrentSurfaceData={hasCurrentSurfaceData}
              loadingTemplates={loadingTemplates}
              isBusy={busy}
              error={error}
              status={status}
              onTemplateChange={handleTemplateChange}
              onHydrationChange={setHydrationJson}
              onRender={() => void handleRenderSavedTemplate()}
            />
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto">
          <SavedTemplatePreview
            operations={renderedOperations}
            surfaceId={renderedSurfaceId}
          />
        </div>
      </div>
    </section>
  );
}

export function SavedTemplateGuidance() {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-slate-600">
        Inspect how an A2UI v1.0 surface can keep its reusable structure separate from
        the data used to render it. The local database stores Express structure and
        required binding paths, not the values shown in the preview. The Agent API must
        be healthy to load and save templates.
      </p>
      <ol className="grid gap-2 text-sm text-slate-700 md:grid-cols-3">
        <li className="rounded-lg bg-white p-3">
          <strong>1. Choose a starter.</strong> Two synthetic templates load from the
          Agent API when this page opens.
        </li>
        <li className="rounded-lg bg-white p-3">
          <strong>2. Edit the hydration JSON.</strong> Starter values are filled in and
          remain separate from the saved structure.
        </li>
        <li className="rounded-lg bg-white p-3">
          <strong>3. Render or redraw.</strong> Inspect the resulting A2UI surface in
          the preview beside the controls.
        </li>
      </ol>
      <p className="text-sm leading-6 text-slate-600">
        To edit the exact current rendered surface without saving a template, use
        <strong> Edit a current surface snapshot</strong> in the workspace. Load the
        current rendered state, edit its A2UI JSON, then render the result in the
        preview. The editor shows one complete snapshot and does not display the update
        history.
      </p>
      <section className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
        <h2 className="font-semibold text-indigo-950">Save your own structure</h2>
        <p className="mt-2 text-sm leading-6 text-indigo-900">
          Ask the shared chat to create a v1.0 A2UI surface, then name and save it in
          the Save reusable structure tab. Select it later and render it with new data.
        </p>
        <p className="mt-2 text-sm leading-6 text-indigo-900">
          The dedicated Surface preview here renders saved templates independently from
          chat and the global Inspector.
        </p>
      </section>
    </div>
  );
}
