"use client";

import { useEffect } from "react";
import { useModalDialog } from "@/hooks/useModalDialog";
import {
  GLOBAL_SHORTCUTS,
  KEYBOARD_SHORTCUT_SECTIONS,
  matchesGlobalShortcut,
} from "@/components/navigation/keyboardShortcutCatalog";

type KeyboardShortcutsPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function KeyboardShortcutsPanel({
  open,
  onOpenChange,
}: KeyboardShortcutsPanelProps) {
  const dialogRef = useModalDialog(open);

  useEffect(() => {
    function handleGlobalShortcut(event: globalThis.KeyboardEvent) {
      if (matchesGlobalShortcut(event, GLOBAL_SHORTCUTS.shortcuts)) {
        event.preventDefault();
        onOpenChange(!open);
      }
    }

    window.addEventListener("keydown", handleGlobalShortcut);
    return () => window.removeEventListener("keydown", handleGlobalShortcut);
  }, [onOpenChange, open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="keyboard-shortcuts-title"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => onOpenChange(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      className={`${open ? "flex" : "hidden"} fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100vw-2rem))] max-w-none flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/40`}
    >
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 id="keyboard-shortcuts-title" className="text-base font-semibold">
            Keyboard shortcuts
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            App shortcuts and keyboard navigation
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Close <kbd className="ml-1 rounded border border-slate-200 px-1">Esc</kbd>
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div className="grid gap-6 sm:grid-cols-2">
          {KEYBOARD_SHORTCUT_SECTIONS.map((section) => (
            <section key={section.title} aria-labelledby={`shortcut-${section.title}`}>
              <h3
                id={`shortcut-${section.title}`}
                className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                {section.title}
              </h3>
              <dl className="space-y-3">
                {section.entries.map((entry, index) => (
                  <div
                    key={`${section.title}-${index}`}
                    className="flex items-start justify-between gap-4"
                  >
                    <dt className="text-sm leading-5 text-slate-700">
                      {entry.description}
                    </dt>
                    <dd className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                      {entry.keys.map((key, keyIndex) => (
                        <span key={key} className="inline-flex items-center gap-1">
                          {keyIndex > 0 && (
                            <span aria-hidden="true" className="text-xs text-slate-400">
                              /
                            </span>
                          )}
                          <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs text-slate-600">
                            {key}
                          </kbd>
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>

      <footer className="shrink-0 border-t border-slate-200 px-5 py-2 text-xs text-slate-500">
        Browser and operating-system shortcuts are not overridden.
      </footer>
    </dialog>
  );
}
