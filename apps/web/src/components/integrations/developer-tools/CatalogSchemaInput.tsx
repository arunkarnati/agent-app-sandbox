export function CatalogSchemaInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      Optional A2UI v1.0 catalog (JSON)
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        placeholder="Leave blank to use the sandbox BasicCatalog."
        className="mt-1 min-h-32 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
      />
      <span className="mt-1 block text-xs font-normal text-slate-500">
        Used for this request only; custom components will not render in the sandbox
        preview.
      </span>
    </label>
  );
}
