export function JsonPreview({ value }: { value: unknown }) {
  return (
    <pre className="max-h-96 overflow-auto rounded-lg bg-slate-950 p-4 text-left text-xs leading-5 text-slate-100">
      {JSON.stringify(value, null, 2) ?? "No data yet."}
    </pre>
  );
}
