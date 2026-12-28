"use client";

import { CopilotChatConfigurationProvider, useAgent } from "@copilotkit/react-core/v2";
import { useSelectedLayoutSegment } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { readBrowserStorageItem, writeBrowserStorageItem } from "@/lib/browser/storage";
import { ReplayMessageSourceProvider } from "@/lib/a2ui/replay/replayMessageSource";
import { getProbeSessionId, getRuntimeAgentIdForProbe } from "@/lib/agentConfig";

type ProbeSessionControls = {
  startFreshChat: () => void;
  rerunInNewChat: (prompt: string) => void;
  consumeRerunPrompt: (threadId: string) => string | undefined;
  threadId: string | undefined;
};

const ProbeSessionControlsContext = createContext<ProbeSessionControls | null>(null);

function subscribeToClientMount() {
  return () => {};
}

function getClientMountSnapshot() {
  return true;
}

function getServerMountSnapshot() {
  return false;
}

function readActiveProbeChatThreads(): Record<string, string> {
  const storedThreads = readBrowserStorageItem("activeProbeChatThreads");
  if (!storedThreads) return {};

  try {
    const parsed: unknown = JSON.parse(storedThreads);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
      return {};

    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] =>
          typeof entry[1] === "string" && entry[1].trim().length > 0,
      ),
    );
  } catch {
    return {};
  }
}

export function useProbeSessionControls(): ProbeSessionControls {
  const controls = useContext(ProbeSessionControlsContext);
  if (!controls) {
    throw new Error(
      "Probe session controls are only available inside ProbeSessionScope.",
    );
  }
  return controls;
}

export function ProbeSessionScope({ children }: { children: ReactNode }) {
  const probeId = useSelectedLayoutSegment() ?? "probe";

  return (
    <ProbeSession key={probeId} probeId={probeId}>
      {children}
    </ProbeSession>
  );
}

function ProbeSession({ children, probeId }: { children: ReactNode; probeId: string }) {
  const isClientMounted = useSyncExternalStore(
    subscribeToClientMount,
    getClientMountSnapshot,
    getServerMountSnapshot,
  );
  const [threadOverride, setThreadOverride] = useState<string>();
  const pendingRerun = useRef<{ threadId: string; prompt: string } | undefined>(
    undefined,
  );
  const threadId =
    threadOverride ??
    (isClientMounted
      ? (readActiveProbeChatThreads()[probeId] ?? getProbeSessionId(probeId))
      : undefined);

  const resetChat = useCallback(
    (prompt?: string) => {
      const nextThreadId = crypto.randomUUID();
      const nextThreads = {
        ...readActiveProbeChatThreads(),
        [probeId]: nextThreadId,
      };
      writeBrowserStorageItem("activeProbeChatThreads", JSON.stringify(nextThreads));
      pendingRerun.current =
        prompt === undefined ? undefined : { threadId: nextThreadId, prompt };
      setThreadOverride(nextThreadId);
    },
    [probeId],
  );

  const startFreshChat = useCallback(() => resetChat(), [resetChat]);
  const rerunInNewChat = useCallback(
    (prompt: string) => resetChat(prompt),
    [resetChat],
  );
  const consumeRerunPrompt = useCallback((targetThreadId: string) => {
    if (pendingRerun.current?.threadId !== targetThreadId) return undefined;
    const { prompt } = pendingRerun.current;
    // Claim synchronously so effect replays and remounts cannot submit twice.
    pendingRerun.current = undefined;
    return prompt;
  }, []);

  const controls = { startFreshChat, rerunInNewChat, consumeRerunPrompt, threadId };

  return (
    <ProbeSessionControlsContext.Provider value={controls}>
      {threadId ? (
        <ConfiguredProbeSession probeId={probeId} threadId={threadId}>
          {children}
        </ConfiguredProbeSession>
      ) : (
        <div className="p-6 text-sm text-slate-600" role="status">
          Connecting to the probe agent…
        </div>
      )}
    </ProbeSessionControlsContext.Provider>
  );
}

function ConfiguredProbeSession({
  children,
  probeId,
  threadId,
}: {
  children: ReactNode;
  probeId: string;
  threadId: string;
}) {
  const agentId = getProbeSessionId(probeId);

  const { isReady } = useAgent({
    agentId,
    runtimeAgentId: getRuntimeAgentIdForProbe(probeId),
    threadId,
  });

  return (
    <CopilotChatConfigurationProvider
      agentId={agentId}
      threadId={threadId}
      isModalDefaultOpen={false}
    >
      <ReplayMessageSourceProvider>
        {/* Wait for runtime sync so probe children bind to the real agent, not useAgent's provisional agent. */}
        {isReady ? (
          children
        ) : (
          <div className="p-6 text-sm text-slate-600" role="status">
            Connecting to the probe agent…
          </div>
        )}
      </ReplayMessageSourceProvider>
    </CopilotChatConfigurationProvider>
  );
}
