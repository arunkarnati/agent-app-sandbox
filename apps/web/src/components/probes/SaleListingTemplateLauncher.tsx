"use client";

import { useAgent, useCopilotKit } from "@copilotkit/react-core/v2";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";

type TemplateMode = "generated" | "authored";

const saleListingInventorySchema = z.object({
  artifact_id: z.string().min(1),
  records: z.array(
    z.object({
      record_id: z.string().min(1),
      title: z.string().min(1),
    }),
  ),
});

function buildTemplatePrompt(
  mode: TemplateMode,
  artifactId: string,
  recordId: string,
): string {
  const listingRequest = `render record ${recordId} from backend artifact ${artifactId}. Load the listing data from that artifact; do not invent or restate the field values.`;

  return mode === "generated"
    ? `Use a model-generated reusable A2UI template with key sale-listing-card and description compact sale-listing detail card to ${listingRequest}`
    : `Use the backend-authored sale-listing template to ${listingRequest}`;
}

export function SaleListingTemplateLauncher() {
  const { agent, isReady } = useAgent();
  const { copilotkit } = useCopilotKit();
  const [artifactId, setArtifactId] = useState<string>();
  const [records, setRecords] = useState<
    z.infer<typeof saleListingInventorySchema>["records"]
  >([]);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [recordsError, setRecordsError] = useState<string>();
  const [recordId, setRecordId] = useState("");
  const [templateMode, setTemplateMode] = useState<TemplateMode>("generated");
  const [submissionError, setSubmissionError] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();

    async function loadListings() {
      try {
        const payload = await fetchJsonResponse<unknown>(
          "/api/probes/template-hydration/records",
          { cache: "no-store", signal: controller.signal },
          "Could not load the sample sale listings.",
        );

        const inventory = saleListingInventorySchema.safeParse(payload);
        if (!inventory.success) {
          throw new Error("Backend returned an invalid sale-listing inventory.");
        }

        setArtifactId(inventory.data.artifact_id);
        setRecords(inventory.data.records);
        setRecordId((current) =>
          inventory.data.records.some((record) => record.record_id === current)
            ? current
            : (inventory.data.records[0]?.record_id ?? ""),
        );
      } catch (error) {
        if (!controller.signal.aborted) {
          setRecordsError(
            error instanceof Error
              ? error.message
              : "Could not load the sample sale listings.",
          );
          setRecords([]);
        }
      } finally {
        if (!controller.signal.aborted) setRecordsLoading(false);
      }
    }

    void loadListings();
    return () => controller.abort();
  }, []);

  async function renderSelectedListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedRecordId = recordId.trim();
    if (!artifactId || !selectedRecordId || !isReady || agent.isRunning) return;

    setSubmissionError(undefined);
    agent.addMessage({
      id: crypto.randomUUID(),
      role: "user",
      content: buildTemplatePrompt(templateMode, artifactId, selectedRecordId),
    });
    try {
      await copilotkit.runAgent({ agent });
    } catch (error) {
      setSubmissionError(
        error instanceof Error ? error.message : "Could not render the listing.",
      );
    }
  }

  return (
    <form
      className="mt-3 flex shrink-0 flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3"
      onSubmit={renderSelectedListing}
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        Listing ID
        <select
          aria-describedby="template-showcase-help"
          className="min-w-64 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-950"
          disabled={
            recordsLoading || recordsError !== undefined || records.length === 0
          }
          onChange={(event) => setRecordId(event.target.value)}
          value={recordId}
        >
          {recordsLoading ? <option value="">Loading listings…</option> : null}
          {!recordsLoading && records.length === 0 ? (
            <option value="">No listings available</option>
          ) : null}
          {records.map((record) => (
            <option key={record.record_id} value={record.record_id}>
              {record.record_id} — {record.title}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        Template
        <select
          className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-950"
          onChange={(event) => setTemplateMode(event.target.value as TemplateMode)}
          value={templateMode}
        >
          <option value="generated">Model-generated</option>
          <option value="authored">Backend-authored</option>
        </select>
      </label>
      <button
        className="rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={
          !isReady ||
          agent.isRunning ||
          recordsLoading ||
          recordsError !== undefined ||
          !artifactId ||
          !recordId
        }
        type="submit"
      >
        {agent.isRunning ? "Rendering…" : "Render listing"}
      </button>
      <p id="template-showcase-help" className="basis-full text-xs text-slate-500">
        Choose a listing from the backend artifact. Each option shows its record ID and
        title; the result appears in this probe&apos;s chat and preview.
      </p>
      {recordsError ? (
        <p className="basis-full text-sm text-rose-700" role="alert">
          {recordsError}
        </p>
      ) : null}
      {submissionError ? (
        <p className="basis-full text-sm text-rose-700" role="alert">
          {submissionError}
        </p>
      ) : null}
    </form>
  );
}
