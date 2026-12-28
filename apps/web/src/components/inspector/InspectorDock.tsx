"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent, ReactNode } from "react";
import { listenForPanelShortcut } from "@/components/navigation/keyboardShortcutCatalog";

const DEFAULT_WIDTH = 352;
const MIN_WIDTH = 288;
const MAX_WIDTH = 560;
const ASIDE_BASE_CLASS_NAME =
  "fixed inset-y-0 left-0 z-[100] flex w-[min(90vw,24rem)] flex-col overflow-hidden border-r border-slate-300 bg-white shadow-xl transition-transform lg:relative lg:z-auto lg:h-full lg:w-[var(--inspector-width)] lg:translate-x-0 lg:shadow-[4px_0_16px_rgba(15,23,42,0.08)]";
const ASIDE_COLLAPSED_CLASS_NAME =
  "lg:pointer-events-none lg:border-transparent lg:shadow-none";
const ASIDE_MOBILE_OPEN_CLASS_NAME = "visible translate-x-0";
const ASIDE_MOBILE_CLOSED_CLASS_NAME =
  "invisible -translate-x-full lg:visible lg:translate-x-0";

export type InspectorDockProps = {
  actions?: ReactNode;
  collapsed: boolean;
  children: ReactNode;
  description: string;
  onCollapsedChange: (collapsed: boolean) => void;
  title: string;
};

export function InspectorDock({
  actions,
  collapsed,
  children,
  description,
  onCollapsedChange,
  title,
}: InspectorDockProps) {
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dragStart = useRef<{ pointerX: number; width: number } | null>(null);
  const asideRef = useRef<HTMLElement>(null);
  const collapsedButtonRef = useRef<HTMLButtonElement>(null);
  const wasCollapsed = useRef(collapsed);
  const isExpanded = !collapsed || mobileOpen;
  const asideClassNames = [ASIDE_BASE_CLASS_NAME];
  if (collapsed) {
    asideClassNames.push(ASIDE_COLLAPSED_CLASS_NAME);
  }
  asideClassNames.push(
    mobileOpen ? ASIDE_MOBILE_OPEN_CLASS_NAME : ASIDE_MOBILE_CLOSED_CLASS_NAME,
  );

  useEffect(() => {
    if (wasCollapsed.current !== collapsed) {
      if (collapsed) {
        collapsedButtonRef.current?.focus();
      } else {
        asideRef.current?.querySelector<HTMLElement>("button")?.focus();
      }
      wasCollapsed.current = collapsed;
    }
  }, [collapsed]);

  useEffect(() => {
    if (!mobileOpen) return;

    const previouslyFocused = document.activeElement;
    const aside = asideRef.current;
    aside?.focus();

    function keepFocusInside(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab" || !aside) return;

      const focusable = Array.from(
        aside.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", keepFocusInside);
    return () => {
      document.removeEventListener("keydown", keepFocusInside);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [mobileOpen]);

  useEffect(
    () =>
      listenForPanelShortcut("inspector", () => {
        if (window.matchMedia("(min-width: 1024px)").matches) {
          onCollapsedChange(!collapsed);
        } else {
          setMobileOpen((open) => !open);
        }
      }),
    [collapsed, onCollapsedChange],
  );

  function startResize(event: PointerEvent<HTMLDivElement>) {
    dragStart.current = { pointerX: event.clientX, width };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function resize(event: PointerEvent<HTMLDivElement>) {
    if (!dragStart.current) return;
    setWidth(
      Math.min(
        MAX_WIDTH,
        Math.max(
          MIN_WIDTH,
          dragStart.current.width + event.clientX - dragStart.current.pointerX,
        ),
      ),
    );
  }

  function stopResize() {
    dragStart.current = null;
  }

  function resizeWithKeyboard(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 32 : 16;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setWidth((current) => Math.max(MIN_WIDTH, current - step));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setWidth((current) => Math.min(MAX_WIDTH, current + step));
    }
  }

  return (
    <div className="relative z-[1300] h-full shrink-0 lg:z-20">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close agent inspector"
          className="fixed inset-0 z-[90] bg-slate-950/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
      <aside
        id="agent-inspector-drawer"
        ref={asideRef}
        aria-label={title}
        aria-modal={mobileOpen || undefined}
        role={mobileOpen ? "dialog" : "complementary"}
        tabIndex={mobileOpen ? -1 : undefined}
        style={
          {
            "--inspector-width": `${collapsed ? 0 : width}px`,
          } as CSSProperties
        }
        aria-hidden={(collapsed && !mobileOpen) || undefined}
        className={asideClassNames.join(" ")}
      >
        {isExpanded ? (
          <>
            <div className="flex shrink-0 flex-wrap items-start gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0 flex-[1_1_12rem]">
                <h2 className="font-semibold text-slate-950">{title}</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {actions}
                <button
                  type="button"
                  aria-label="Collapse agent inspector"
                  title="Collapse agent inspector"
                  className="hidden rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-950 lg:block"
                  onClick={() => onCollapsedChange(true)}
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  aria-label="Close agent inspector"
                  className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-950 lg:hidden"
                  onClick={() => setMobileOpen(false)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
            </div>
            {children}
          </>
        ) : null}
        {!collapsed ? (
          <div
            role="separator"
            aria-label="Resize agent inspector"
            aria-orientation="vertical"
            aria-valuemin={MIN_WIDTH}
            aria-valuemax={MAX_WIDTH}
            aria-valuenow={width}
            tabIndex={0}
            onPointerDown={startResize}
            onPointerMove={resize}
            onPointerUp={stopResize}
            onPointerCancel={stopResize}
            onKeyDown={resizeWithKeyboard}
            className="absolute inset-y-0 right-0 hidden w-2 -translate-x-1/2 cursor-col-resize touch-none bg-transparent hover:bg-indigo-300/60 focus-visible:bg-indigo-400/60 focus-visible:outline-none lg:block"
          />
        ) : null}
      </aside>
      {collapsed ? (
        <button
          ref={collapsedButtonRef}
          type="button"
          aria-label="Expand agent inspector"
          aria-controls="agent-inspector-drawer"
          aria-expanded={false}
          title="Expand agent inspector"
          className="fixed bottom-6 right-24 z-[1100] hidden size-12 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow-lg transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 lg:flex"
          onClick={() => onCollapsedChange(false)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="size-5"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M8 4v16M11 8h6M11 12h6M11 16h4" />
          </svg>
        </button>
      ) : null}
      <button
        type="button"
        aria-expanded={mobileOpen}
        aria-controls="agent-inspector-drawer"
        aria-hidden={mobileOpen || undefined}
        tabIndex={mobileOpen ? -1 : 0}
        className={`fixed bottom-4 left-4 z-[80] rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 lg:hidden ${mobileOpen ? "pointer-events-none invisible" : "visible"}`}
        onClick={() => setMobileOpen(true)}
      >
        Agent inspector
      </button>
    </div>
  );
}
