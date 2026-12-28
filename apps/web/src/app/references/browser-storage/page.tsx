import { RelatedPages } from "@/components/navigation/RelatedPages";
import { getRelatedPages } from "@/components/navigation/relatedPageCatalog";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { BROWSER_STORAGE_ITEMS } from "@/lib/browser/storage";
import { REFERENCE_PURPOSE_CATALOG } from "@/lib/references/referenceCatalog";

export default function BrowserStorageReferencePage() {
  return (
    <main className="min-h-full bg-slate-50 px-5 py-8 text-slate-950 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <WorkspaceHeader
          eyebrow="App capability reference"
          title="Browser storage app capability"
          description={REFERENCE_PURPOSE_CATALOG["browser-storage"]}
        />

        <section aria-labelledby="storage-inventory-title" className="space-y-4">
          <div>
            <h2 id="storage-inventory-title" className="text-lg font-semibold">
              Registered state
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              The registry is the source of truth for stored keys and scopes. App
              features use the shared storage module to read, write, remove, and
              subscribe to these entries.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
              <caption className="sr-only">
                Browser storage items, scopes, keys, and purposes
              </caption>
              <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Item
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Scope
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Storage key
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Purpose
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {Object.entries(BROWSER_STORAGE_ITEMS).map(([itemId, item]) => (
                  <tr key={itemId}>
                    <th scope="row" className="px-4 py-4 font-medium text-slate-950">
                      {item.label}
                    </th>
                    <td className="px-4 py-4 text-slate-700">
                      {item.area === "local" ? "Local storage" : "Tab session"}
                    </td>
                    <td className="px-4 py-4">
                      <code className="break-all rounded bg-slate-100 px-1.5 py-1 text-xs text-slate-800">
                        {item.key}
                      </code>
                    </td>
                    <td className="px-4 py-4 leading-6 text-slate-700">
                      {item.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section
          aria-labelledby="storage-scopes-title"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 id="storage-scopes-title" className="font-semibold">
            Storage scopes
          </h2>
          <dl className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-slate-900">Local storage</dt>
              <dd className="mt-1 text-sm leading-6 text-slate-600">
                Persists across page reloads and browser sessions until cleared.
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-900">Tab session</dt>
              <dd className="mt-1 text-sm leading-6 text-slate-600">
                Persists across reloads in the current tab and is cleared when that tab
                session ends.
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm leading-6 text-slate-600">
            The web lint command checks that browser storage access goes through the
            shared storage module and that consumers use registered item IDs.
          </p>
        </section>

        <RelatedPages links={getRelatedPages("reference", "browser-storage")} />
      </div>
    </main>
  );
}
