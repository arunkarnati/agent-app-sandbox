"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Message } from "@ag-ui/client";

export type ActiveReplayMessageSource = {
  name: string;
  currentEvent: number;
  eventCount: number;
  messages: Message[];
};

type ReplayMessageSourceContextValue = {
  activeReplay: ActiveReplayMessageSource | undefined;
  setActiveReplay: (source: ActiveReplayMessageSource | undefined) => void;
};

const ReplayMessageSourceContext = createContext<
  ReplayMessageSourceContextValue | undefined
>(undefined);

export function ReplayMessageSourceProvider({ children }: { children: ReactNode }) {
  const [activeReplay, setActiveReplay] = useState<ActiveReplayMessageSource>();
  const value = useMemo(() => ({ activeReplay, setActiveReplay }), [activeReplay]);

  return (
    <ReplayMessageSourceContext.Provider value={value}>
      {children}
    </ReplayMessageSourceContext.Provider>
  );
}

export function useReplayMessageSource(): ReplayMessageSourceContextValue {
  const value = useContext(ReplayMessageSourceContext);
  if (!value) {
    throw new Error("ReplayMessageSourceProvider is missing from the probe shell.");
  }

  return value;
}
