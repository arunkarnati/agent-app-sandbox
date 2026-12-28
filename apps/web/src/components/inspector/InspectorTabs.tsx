"use client";

import { useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

type InspectorTab = {
  id: string;
  label: string;
  content: ReactNode;
};

type InspectorTabsProps = {
  label: string;
  tabs: InspectorTab[];
};

export function InspectorTabs({ label, tabs }: InspectorTabsProps) {
  const instanceId = useId();
  const [selectedTabId, setSelectedTabId] = useState(tabs[0]?.id ?? "");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === selectedTabId),
  );
  const activeTab = tabs[activeIndex];

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;

    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % tabs.length;
        break;
      case "ArrowLeft":
        nextIndex = (index - 1 + tabs.length) % tabs.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = tabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    setSelectedTabId(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  if (!activeTab) {
    return null;
  }

  return (
    <div className="flex min-h-0 flex-col">
      <div
        role="tablist"
        aria-label={label}
        aria-orientation="horizontal"
        className="sticky top-0 z-10 -mx-4 mb-4 flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 sm:-mx-6 sm:px-6"
      >
        {tabs.map((tab, index) => {
          const isSelected = index === activeIndex;

          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              id={`${instanceId}-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${instanceId}-panel-${index}`}
              tabIndex={isSelected ? 0 : -1}
              className={`shrink-0 border-b-2 px-3 py-2 text-sm transition ${
                isSelected
                  ? "border-indigo-700 font-medium text-indigo-900"
                  : "border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              }`}
              onClick={() => setSelectedTabId(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab, index) => {
        const isSelected = index === activeIndex;

        return (
          <div
            key={tab.id}
            id={`${instanceId}-panel-${index}`}
            role="tabpanel"
            aria-labelledby={`${instanceId}-tab-${index}`}
            hidden={!isSelected}
            tabIndex={isSelected ? 0 : -1}
            className="min-h-0 flex-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-700"
          >
            {isSelected ? activeTab.content : null}
          </div>
        );
      })}
    </div>
  );
}
