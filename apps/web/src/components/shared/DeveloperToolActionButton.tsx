"use client";

import { useState } from "react";
import {
  clearA2UIDeveloperToolHandoff,
  OPEN_A2UI_DEVELOPER_TOOLS_EVENT,
  writeDeveloperToolHandoff,
  type A2UIDeveloperToolHandoffInput,
} from "@/lib/a2ui/developerToolHandoff";

export function DeveloperToolActionButton({
  label,
  payload,
  onAction,
}: {
  label: string;
  payload?: A2UIDeveloperToolHandoffInput;
  onAction?: () => void;
}) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function activate() {
    if (onAction) {
      onAction();
      return;
    }

    if (payload) {
      if (!writeDeveloperToolHandoff(payload)) {
        setErrorMessage(
          "Could not open developer tools. Check browser session storage.",
        );
        return;
      }
    } else {
      clearA2UIDeveloperToolHandoff();
    }

    setErrorMessage(null);
    const event = new CustomEvent<{ handled: boolean }>(
      OPEN_A2UI_DEVELOPER_TOOLS_EVENT,
      { detail: { handled: false } },
    );
    window.dispatchEvent(event);
    if (!event.detail.handled) {
      clearA2UIDeveloperToolHandoff();
      setErrorMessage("A2UI tools are not available in this workspace.");
    }
  }

  const tooltipText = errorMessage ?? label;

  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={activate}
        className="inline-flex size-9 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="size-4"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 4h6v6m-10 4L20 4" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"
          />
        </svg>
      </button>
      <span
        role="tooltip"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {tooltipText}
      </span>
      {errorMessage ? (
        <span role="alert" className="sr-only">
          {tooltipText}
        </span>
      ) : null}
    </span>
  );
}
