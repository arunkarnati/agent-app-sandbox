"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

export type ProbeTabItem = {
  id: string;
  label: string;
  content: ReactNode;
};

type ProbeTabsProps = {
  idPrefix: string;
  label: string;
  tabs: readonly ProbeTabItem[];
  defaultTabId?: string;
  selectedTabId?: string;
  onSelectedTabIdChange?: (tabId: string) => void;
  mountActiveOnly?: boolean;
};

export function ProbeTabs({
  idPrefix,
  label,
  tabs,
  defaultTabId,
  selectedTabId: controlledTabId,
  onSelectedTabIdChange,
  mountActiveOnly = false,
}: ProbeTabsProps) {
  const tabListRef = useRef<HTMLDivElement>(null);
  const [uncontrolledTabId, setUncontrolledTabId] = useState(
    defaultTabId ?? tabs[0]?.id ?? "",
  );
  const selectedTabId = controlledTabId ?? uncontrolledTabId;
  const selectedIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === selectedTabId),
  );
  const activeTab = tabs[selectedIndex];

  function selectTab(tabId: string) {
    if (controlledTabId === undefined) setUncontrolledTabId(tabId);
    onSelectedTabIdChange?.(tabId);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let nextIndex: number | undefined;
    if (event.key === "ArrowRight") nextIndex = (selectedIndex + 1) % tabs.length;
    if (event.key === "ArrowLeft") {
      nextIndex = (selectedIndex - 1 + tabs.length) % tabs.length;
    }
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    selectTab(nextTab.id);
    tabListRef.current
      ?.querySelector<HTMLButtonElement>(`[data-probe-tab-index="${nextIndex}"]`)
      ?.focus();
  }

  if (!activeTab) return null;

  const tabElementId = (tab: ProbeTabItem) => `${idPrefix}-tab-${tab.id}`;
  const panelElementId = (tab: ProbeTabItem) => `${idPrefix}-panel-${tab.id}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        ref={tabListRef}
        role="tablist"
        aria-label={label}
        aria-orientation="horizontal"
        onKeyDown={handleKeyDown}
        className="flex shrink-0 gap-2 overflow-x-auto border-b border-slate-200"
      >
        {tabs.map((tab, index) => {
          const isSelected = tab.id === activeTab.id;
          return (
            <button
              key={tab.id}
              id={tabElementId(tab)}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelElementId(tab)}
              tabIndex={isSelected ? 0 : -1}
              data-probe-tab-index={index}
              onClick={() => selectTab(tab.id)}
              className={`shrink-0 border-b-2 px-3 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                isSelected
                  ? "border-indigo-700 text-indigo-900"
                  : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {tabs.map((tab) => (
        <section
          key={tab.id}
          id={panelElementId(tab)}
          role="tabpanel"
          aria-labelledby={tabElementId(tab)}
          tabIndex={0}
          hidden={tab.id !== activeTab.id}
          className="min-h-0 flex-1 overflow-y-auto py-4 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          {!mountActiveOnly || tab.id === activeTab.id ? tab.content : null}
        </section>
      ))}
    </div>
  );
}
