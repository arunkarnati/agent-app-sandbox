import Link from "next/link";

export interface RelatedPageLink {
  href: string;
  label: string;
}

export function RelatedPages({ links }: { links: readonly RelatedPageLink[] }) {
  if (links.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Related pages"
      className="rounded-xl border border-slate-200 bg-white px-4 py-3"
    >
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Related pages
      </h2>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              className="text-sm font-medium text-indigo-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              {label} →
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
