"use client";

import { useState } from "react";
import { readJsonResponse } from "@/lib/client/readJsonResponse";

const MAX_PDF_BYTES = 5 * 1024 * 1024;
const SAMPLE_PDF_URL = "/fixtures/document-extraction/synthetic-itemized-receipt.pdf";

type ReceiptLineItem = {
  description: string;
  quantity: string | null;
  amount: string | null;
};

type ExtractionEvidence = {
  field: string;
  page: number;
  quote: string;
};

type ReceiptExtraction = {
  document_type: string | null;
  reference_id: string | null;
  document_date: string | null;
  currency: string | null;
  items: ReceiptLineItem[];
  subtotal: string | null;
  tax: string | null;
  total: string | null;
  evidence: ExtractionEvidence[];
  notes: string[];
};

export function DocumentExtractionProbe() {
  const [file, setFile] = useState<File | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReceiptExtraction | null>(null);
  const [sampleCheck, setSampleCheck] = useState<boolean | null>(null);

  async function loadSample() {
    setIsLoadingSample(true);
    setError(null);
    setResult(null);
    setSampleCheck(null);
    try {
      const response = await fetch(SAMPLE_PDF_URL, { cache: "no-store" });
      if (!response.ok)
        throw new Error("The bundled synthetic PDF could not be loaded.");
      const blob = await response.blob();
      setFile(
        new File([blob], "synthetic-itemized-receipt.pdf", {
          type: "application/pdf",
        }),
      );
      setIsSample(true);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "The sample PDF could not be loaded.",
      );
    } finally {
      setIsLoadingSample(false);
    }
  }

  function selectFile(selected: File | undefined) {
    setFile(selected ?? null);
    setIsSample(false);
    setError(null);
    setResult(null);
    setSampleCheck(null);
  }

  async function extract() {
    if (!file) return;
    setIsExtracting(true);
    setError(null);
    setResult(null);
    setSampleCheck(null);
    try {
      const response = await fetch("/api/probes/document-extraction", {
        method: "POST",
        headers: { "Content-Type": "application/pdf" },
        body: file,
        cache: "no-store",
      });
      const payload = await readJsonResponse<ReceiptExtraction>(
        response,
        "The PDF could not be extracted.",
      );
      setResult(payload);
      if (isSample) setSampleCheck(matchesSample(payload));
    } catch (extractError) {
      setError(
        extractError instanceof Error
          ? extractError.message
          : "The PDF could not be extracted.",
      );
    } finally {
      setIsExtracting(false);
    }
  }

  return (
    <section
      aria-labelledby="document-extraction-title"
      className="h-full overflow-y-auto"
    >
      <header className="border-b border-slate-200 pb-4">
        <h1 id="document-extraction-title" className="text-2xl font-semibold">
          Extract data from a PDF
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Send one synthetic itemized receipt or another synthetic PDF to the local
          Agent API. Review structured fields and page-level quotes from the configured
          model.
        </p>
      </header>

      <section
        aria-label="PDF upload"
        className="mt-4 rounded-lg border border-slate-200 bg-white p-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadSample}
            disabled={isLoadingSample || isExtracting}
            className="rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoadingSample ? "Loading sample…" : "Load synthetic sample PDF"}
          </button>
          <label className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">
            Choose a PDF
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              onChange={(event) => selectFile(event.currentTarget.files?.[0])}
              disabled={isExtracting}
            />
          </label>
          <button
            type="button"
            onClick={extract}
            disabled={
              !file || file.size > MAX_PDF_BYTES || isExtracting || isLoadingSample
            }
            className="rounded-md border border-indigo-300 px-3 py-2 text-sm font-medium text-indigo-900 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isExtracting ? "Extracting…" : "Extract fields"}
          </button>
        </div>

        {file ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm">
            <span className="break-all font-medium text-slate-800">{file.name}</span>
            <span className="text-slate-600">{formatBytes(file.size)} · PDF</span>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600">
            Choose the bundled sample or a synthetic PDF up to 5 MiB.
          </p>
        )}

        {file && file.size > MAX_PDF_BYTES ? (
          <p className="mt-2 text-sm text-rose-800" role="alert">
            PDF files must be 5 MiB or smaller.
          </p>
        ) : null}
        {error ? (
          <p
            className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        {isExtracting ? (
          <p className="mt-3 text-sm text-indigo-800" role="status" aria-live="polite">
            The PDF is being sent to the configured Agent API and model for extraction.
          </p>
        ) : null}
      </section>

      {result ? (
        <ExtractionResult result={result} sampleCheck={sampleCheck} />
      ) : (
        <section className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
          Extracted fields and supporting quotes will appear here.
        </section>
      )}
    </section>
  );
}

export function DocumentExtractionGuidance() {
  return (
    <section className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-4 text-sm leading-6 text-slate-700">
      <h2 className="font-semibold text-indigo-950">How this probe handles files</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Load the synthetic receipt or choose one synthetic PDF up to 5 MiB.</li>
        <li>
          Submit it to the local Agent API and inspect extracted fields and page quotes.
        </li>
        <li>Use the sample check to compare known values from the bundled receipt.</li>
      </ol>
      <p className="mt-2">
        The browser and Agent API keep file bytes in request memory only; the probe does
        not save uploads to disk or browser storage. The configured model receives the
        PDF, so model-provider processing and retention are governed by that provider.
        If OBSERVABILITY_CAPTURE_CONTENT is enabled, extracted values may also appear in
        configured trace destinations. Use only synthetic documents. This demo covers
        text-based PDFs and does not verify OCR for scanned pages.
      </p>
    </section>
  );
}

function ExtractionResult({
  result,
  sampleCheck,
}: {
  result: ReceiptExtraction;
  sampleCheck: boolean | null;
}) {
  return (
    <div className="mt-4 space-y-3">
      {sampleCheck !== null ? (
        <p
          className={`rounded-md border px-3 py-2 text-sm font-medium ${sampleCheck ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-950"}`}
          role="status"
        >
          Sample check {sampleCheck ? "passed" : "did not match"}: expected reference,
          date, line items, and total compared with the bundled synthetic receipt.
        </p>
      ) : null}

      <section
        aria-label="Extracted fields"
        className="rounded-lg border border-slate-200 bg-white p-4"
      >
        <h2 className="text-sm font-semibold text-slate-950">Extracted fields</h2>
        <dl className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field label="Document type" value={result.document_type} />
          <Field label="Reference ID" value={result.reference_id} />
          <Field label="Date" value={result.document_date} />
          <Field label="Currency" value={result.currency} />
          <Field label="Subtotal" value={result.subtotal} />
          <Field label="Tax" value={result.tax} />
          <Field label="Total" value={result.total} />
        </dl>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-96 text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="py-2 pr-3">
                  Item
                </th>
                <th scope="col" className="py-2 pr-3">
                  Quantity
                </th>
                <th scope="col" className="py-2">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {result.items.length ? (
                result.items.map((item, index) => (
                  <tr
                    key={`${item.description}-${index}`}
                    className="border-b border-slate-100"
                  >
                    <td className="py-2 pr-3 text-slate-900">{item.description}</td>
                    <td className="py-2 pr-3 text-slate-700">
                      {item.quantity ?? "Not found"}
                    </td>
                    <td className="py-2 text-slate-700">
                      {item.amount ?? "Not found"}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="py-3 text-slate-600">
                    No line items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section
        aria-label="Source evidence"
        className="rounded-lg border border-slate-200 bg-white p-4"
      >
        <h2 className="text-sm font-semibold text-slate-950">Source evidence</h2>
        <p className="mt-1 text-xs text-slate-600">
          Quotes and page numbers are model-reported; check them against the PDF.
        </p>
        {result.evidence.length ? (
          <ul className="mt-3 space-y-2">
            {result.evidence.map((item, index) => (
              <li
                key={`${item.field}-${item.page}-${index}`}
                className="rounded-md bg-slate-50 px-3 py-2 text-sm"
              >
                <span className="font-medium text-slate-900">{item.field}</span>
                <span className="ml-2 text-xs text-slate-600">Page {item.page}</span>
                <blockquote className="mt-1 text-slate-700">“{item.quote}”</blockquote>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            No supporting quotes were returned.
          </p>
        )}
        {result.notes.length ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-900">
            {result.notes.map((note, index) => (
              <li key={`${note}-${index}`}>{note}</li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm text-slate-900">
        {value ?? "Not found"}
      </dd>
    </div>
  );
}

function matchesSample(result: ReceiptExtraction) {
  return (
    normalize(result.reference_id) === "DEMO2048" &&
    dateMatchesSample(result.document_date) &&
    result.items.length === 2 &&
    result.items.some(
      (item) =>
        normalize(item.description).includes("cedar") &&
        normalize(item.description).includes("organizer") &&
        normalize(item.quantity) === "2",
    ) &&
    result.items.some(
      (item) =>
        normalize(item.description).includes("maple") &&
        normalize(item.description).includes("notebook") &&
        normalize(item.quantity) === "3",
    ) &&
    normalize(result.total).includes("3132")
  );
}

function dateMatchesSample(value: string | null) {
  const normalized = normalize(value);
  return [
    "20260314",
    "03142026",
    "3142026",
    "14mar2026",
    "14march2026",
    "march142026",
  ].some((expected) => normalized.includes(expected));
}

function normalize(value: string | null | undefined) {
  return value?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";
}

function formatBytes(size: number) {
  return `${(size / 1024).toFixed(0)} KiB`;
}
