"use client";

import { useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";

export type ProbeStage<Id extends string> = {
  id: Id;
  label: string;
  hint: string;
  owner: string;
  description: string;
};

type ProbeStagePanelProps<Id extends string> = {
  idPrefix: string;
  label: string;
  stages: readonly ProbeStage<Id>[];
  selectedStage: Id;
  onStageChange: (stage: Id) => void;
  renderStage: (stage: ProbeStage<Id>) => ReactNode;
};

export function ProbeStagePanel<Id extends string>({
  idPrefix,
  label,
  stages,
  selectedStage,
  onStageChange,
  renderStage,
}: ProbeStagePanelProps<Id>) {
  const tabListRef = useRef<HTMLDivElement>(null);
  const selectedIndex = Math.max(
    0,
    stages.findIndex((stage) => stage.id === selectedStage),
  );
  const activeStage = stages[selectedIndex];

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let nextIndex: number | undefined;
    if (event.key === "ArrowDown") nextIndex = (selectedIndex + 1) % stages.length;
    if (event.key === "ArrowUp") {
      nextIndex = (selectedIndex - 1 + stages.length) % stages.length;
    }
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = stages.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    const nextStage = stages[nextIndex];
    onStageChange(nextStage.id);
    tabListRef.current
      ?.querySelector<HTMLButtonElement>(`[data-stage-index="${nextIndex}"]`)
      ?.focus();
  }

  if (!activeStage) return null;

  const tabId = (stage: ProbeStage<Id>) => `${idPrefix}-tab-${stage.id}`;
  const panelId = `${idPrefix}-panel`;

  return (
    <div className="mt-4 grid shrink-0 gap-4 md:h-[min(70vh,48rem)] md:min-h-[36rem] md:grid-cols-[15rem_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)]">
      <nav
        ref={tabListRef}
        role="tablist"
        aria-label={label}
        aria-orientation="vertical"
        onKeyDown={handleKeyDown}
        className="flex gap-2 overflow-x-auto md:h-full md:min-h-0 md:flex-col md:overflow-x-hidden md:overflow-y-auto"
      >
        {stages.map((stage, index) => {
          const isSelected = stage.id === activeStage.id;
          return (
            <button
              key={stage.id}
              id={tabId(stage)}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              data-stage-index={index}
              onClick={() => onStageChange(stage.id)}
              className={`min-w-52 rounded-lg border px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 md:min-w-0 ${
                isSelected
                  ? "border-indigo-600 bg-indigo-50 text-indigo-950"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span className="block text-sm font-semibold">{stage.label}</span>
              <span className="mt-1 block text-xs leading-5 text-slate-600">
                {stage.hint}
              </span>
              <span className="mt-2 block text-xs leading-5 text-indigo-800">
                {stage.owner}
              </span>
            </button>
          );
        })}
      </nav>

      <section
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(activeStage)}
        tabIndex={0}
        className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 md:h-full md:min-h-0 md:overflow-y-auto"
      >
        <header className="mb-4 border-b border-slate-100 pb-3">
          <h2 className="text-lg font-semibold text-slate-950">{activeStage.label}</h2>
          <p className="mt-1 text-sm text-slate-600">{activeStage.description}</p>
        </header>
        {renderStage(activeStage)}
      </section>
    </div>
  );
}
