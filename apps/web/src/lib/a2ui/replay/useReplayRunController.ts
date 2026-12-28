"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReplayRun } from "./replayRun";
import { useReplayMessageSource } from "./replayMessageSource";
import { deleteReplayRun, listReplayRuns, saveReplayRun } from "./replayRunStore";

export type ReplayRunSource = "built-in" | "saved";
export type ReplayRunEntry = {
  key: string;
  source: ReplayRunSource;
  run: ReplayRun;
};
export type ReplayRunPosition = "start" | "end";

type ReplayRunControllerOptions = {
  probeId?: string;
  builtInRuns?: ReplayRun[];
  initialKey?: string;
  initialPosition?: ReplayRunPosition;
  currentKey?: string;
};

const EMPTY_RUNS: ReplayRun[] = [];
export const CURRENT_REPLAY_SELECTION = "current";

export function getReplayRunKey(source: ReplayRunSource, runId: string): string {
  return `${source}:${runId}`;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not read saved replay runs.";
}

export function useReplayRunController({
  probeId,
  builtInRuns = EMPTY_RUNS,
  initialKey,
  initialPosition = "start",
  currentKey = CURRENT_REPLAY_SELECTION,
}: ReplayRunControllerOptions = {}) {
  const { setActiveReplay } = useReplayMessageSource();
  const [savedRuns, setSavedRuns] = useState<ReplayRun[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [selectedKey, setSelectedKey] = useState(
    initialKey ??
      (builtInRuns[0] ? getReplayRunKey("built-in", builtInRuns[0].id) : currentKey),
  );
  const [currentIndex, setCurrentIndex] = useState(() => {
    if (initialPosition !== "end") return 0;
    const initialRun = builtInRuns.find(
      (run) => getReplayRunKey("built-in", run.id) === initialKey,
    );
    return Math.max((initialRun?.messages.length ?? 1) - 1, 0);
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const playbackIndex = useRef(currentIndex);

  const entries = useMemo<ReplayRunEntry[]>(
    () => [
      ...builtInRuns.map((run) => ({
        key: getReplayRunKey("built-in", run.id),
        source: "built-in" as const,
        run,
      })),
      ...savedRuns.map((run) => ({
        key: getReplayRunKey("saved", run.id),
        source: "saved" as const,
        run,
      })),
    ],
    [builtInRuns, savedRuns],
  );
  const selectedEntry = entries.find((entry) => entry.key === selectedKey);
  const selectedRun = selectedEntry?.run;
  const visibleMessages = useMemo(
    () => (selectedRun ? selectedRun.messages.slice(0, currentIndex + 1) : []),
    [currentIndex, selectedRun],
  );

  const refreshSavedRuns = useCallback(async () => {
    try {
      const runs = await listReplayRuns(probeId);
      setSavedRuns(runs);
      setError(undefined);
      return runs;
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      throw loadError;
    }
  }, [probeId]);

  useEffect(() => {
    let cancelled = false;

    async function loadRuns() {
      setIsLoading(true);
      try {
        const runs = await listReplayRuns(probeId);
        if (!cancelled) {
          setSavedRuns(runs);
          setError(undefined);
        }
      } catch (loadError) {
        if (!cancelled) setError(getErrorMessage(loadError));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadRuns();
    return () => {
      cancelled = true;
    };
  }, [probeId]);

  useEffect(() => {
    playbackIndex.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    if (!isPlaying || !selectedRun) return;

    const timer = window.setInterval(() => {
      const lastIndex = selectedRun.messages.length - 1;
      const nextIndex = Math.min(playbackIndex.current + 1, lastIndex);
      playbackIndex.current = nextIndex;
      setCurrentIndex(nextIndex);

      if (nextIndex >= lastIndex) {
        window.clearInterval(timer);
        setIsPlaying(false);
      }
    }, 700);

    return () => window.clearInterval(timer);
  }, [isPlaying, selectedRun]);

  useEffect(() => {
    if (!selectedRun) {
      setActiveReplay(undefined);
      return;
    }

    // Replay is a read-only message source for the inspector; it never mutates
    // CopilotKit messages, thread IDs, or the active chat session.
    setActiveReplay({
      name: selectedRun.name,
      currentEvent: Math.min(currentIndex + 1, selectedRun.messages.length),
      eventCount: selectedRun.messages.length,
      messages: visibleMessages,
    });
  }, [currentIndex, selectedRun, setActiveReplay, visibleMessages]);

  useEffect(() => () => setActiveReplay(undefined), [setActiveReplay]);

  const selectRun = useCallback(
    (
      key: string,
      options: { autoplay?: boolean; position?: ReplayRunPosition } = {},
    ) => {
      const run = entries.find((entry) => entry.key === key)?.run;
      const position = options.position ?? "start";
      const nextIndex =
        position === "end" ? Math.max((run?.messages.length ?? 1) - 1, 0) : 0;
      playbackIndex.current = nextIndex;
      setSelectedKey(key);
      setCurrentIndex(nextIndex);
      setIsPlaying(
        key !== currentKey &&
          (options.autoplay ?? true) &&
          (!run || nextIndex < run.messages.length - 1),
      );
    },
    [currentKey, entries],
  );

  const replayFromStart = useCallback(() => {
    if (!selectedRun) return;
    playbackIndex.current = 0;
    setCurrentIndex(0);
    setIsPlaying(selectedRun.messages.length > 1);
  }, [selectedRun]);

  const pause = useCallback(() => setIsPlaying(false), []);

  const moveToEvent = useCallback(
    (index: number) => {
      if (!selectedRun) return;
      const nextIndex = Math.max(0, Math.min(index, selectedRun.messages.length - 1));
      playbackIndex.current = nextIndex;
      setIsPlaying(false);
      setCurrentIndex(nextIndex);
    },
    [selectedRun],
  );

  const saveRun = useCallback(
    async (run: ReplayRun) => {
      await saveReplayRun(run);
      const runs = await refreshSavedRuns();
      const key = getReplayRunKey("saved", run.id);
      const nextIndex = 0;
      playbackIndex.current = nextIndex;
      setSelectedKey(key);
      setCurrentIndex(nextIndex);
      setIsPlaying(run.messages.length > 1);
      return runs;
    },
    [refreshSavedRuns],
  );

  const deleteRun = useCallback(
    async (runId: string) => {
      await deleteReplayRun(runId);
      return refreshSavedRuns();
    },
    [refreshSavedRuns],
  );

  return {
    entries,
    savedRuns,
    isLoading,
    error,
    selectedKey,
    selectedEntry,
    selectedRun,
    currentIndex,
    visibleMessages,
    isPlaying,
    selectRun,
    replayFromStart,
    pause,
    moveToEvent,
    refreshSavedRuns,
    saveRun,
    deleteRun,
  };
}
