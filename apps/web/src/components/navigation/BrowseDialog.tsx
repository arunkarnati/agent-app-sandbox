"use client";

import Link from "next/link";
import { NAVIGATION_GROUPS } from "@/components/navigation/navigationCatalog";
import { useModalDialog } from "@/hooks/useModalDialog";

export function BrowseDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const dialogRef = useModalDialog(open);

  return (
    <dialog
      id="browse-dialog"
      ref={dialogRef}
      aria-labelledby="browse-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => onOpenChange(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      className={`${open ? "flex" : "hidden"} fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(60rem,calc(100vw-2rem))] max-w-none flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/40`}
    >
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 id="browse-dialog-title" className="text-base font-semibold">
            Browse sandbox pages
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Choose a section or open a specific page directly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="shrink-0 rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Close <kbd className="ml-1 rounded border border-slate-300 px-1">Esc</kbd>
        </button>
      </header>

      <nav
        aria-label="All sandbox sections and pages"
        className="grid min-h-0 gap-3 overflow-y-auto p-4 sm:grid-cols-2"
      >
        {NAVIGATION_GROUPS.map((group) => {
          const headingId = getNavigationGroupHeadingId(group.href);

          return (
            <section
              key={group.href}
              aria-labelledby={headingId}
              className="rounded-xl border border-slate-200 p-4"
            >
              <h3 id={headingId} className="text-sm font-semibold">
                <Link
                  href={group.href}
                  onClick={() => onOpenChange(false)}
                  className="rounded-sm text-indigo-800 hover:text-indigo-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  {group.label} <span aria-hidden="true">→</span>
                </Link>
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                {group.description}
              </p>
              {group.items.length > 0 ? (
                <details className="mt-3 border-t border-slate-100 pt-2">
                  <summary className="w-fit cursor-pointer rounded-sm text-xs font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
                    Show all {group.items.length} pages
                  </summary>
                  <ul className="mt-2 space-y-1 pl-3">
                    {group.items.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => onOpenChange(false)}
                          className="block rounded-sm py-1 text-xs text-slate-700 hover:text-indigo-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </section>
          );
        })}
      </nav>
    </dialog>
  );
}

function getNavigationGroupHeadingId(href: string) {
  const slug = href === "/" ? "dashboard" : href.slice(1).replaceAll("/", "-");
  return `browse-group-${slug}`;
}
