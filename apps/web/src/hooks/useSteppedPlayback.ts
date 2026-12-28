import { useCallback, useEffect, useState } from "react";

function getPlaybackStatus(isPlaying: boolean, isComplete: boolean, stepIndex: number) {
  if (isPlaying) return "Streaming";
  if (isComplete) return "Complete";
  if (stepIndex > 0) return "Paused";
  return "Ready";
}

interface UseSteppedPlaybackOptions {
  totalSteps: number;
  intervalMs: number;
  visibleEventCount?: number;
  onStep?: (stepIndex: number) => void;
  onReset?: () => void;
}

export function useSteppedPlayback({
  totalSteps,
  intervalMs,
  visibleEventCount,
  onStep,
  onReset,
}: UseSteppedPlaybackOptions) {
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedEventIndex, setSelectedEventIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const eventCount = visibleEventCount ?? stepIndex;
  const activeEventIndex =
    selectedEventIndex !== null && selectedEventIndex < eventCount
      ? selectedEventIndex
      : eventCount - 1;
  const isComplete = stepIndex === totalSteps;

  const reset = useCallback(() => {
    setIsPlaying(false);
    setStepIndex(0);
    setSelectedEventIndex(null);
    onReset?.();
  }, [onReset]);

  const advance = useCallback(() => {
    if (stepIndex >= totalSteps) {
      setIsPlaying(false);
      return;
    }

    onStep?.(stepIndex);
    const nextStepIndex = stepIndex + 1;
    setStepIndex(nextStepIndex);
    if (nextStepIndex === totalSteps) setIsPlaying(false);
  }, [onStep, stepIndex, totalSteps]);

  const step = useCallback(() => {
    setIsPlaying(false);
    advance();
  }, [advance]);

  const replay = useCallback(() => {
    reset();
    setIsPlaying(true);
  }, [reset]);

  const start = useCallback(() => {
    if (isComplete) reset();
    setIsPlaying(true);
  }, [isComplete, reset]);

  const pause = useCallback(() => setIsPlaying(false), []);

  useEffect(() => {
    if (!isPlaying) return;

    const timer = window.setTimeout(advance, intervalMs);
    return () => window.clearTimeout(timer);
  }, [advance, intervalMs, isPlaying]);

  const status = getPlaybackStatus(isPlaying, isComplete, stepIndex);

  return {
    activeEventIndex,
    isComplete,
    isPlaying,
    pause,
    replay,
    reset,
    selectedEventIndex,
    setSelectedEventIndex,
    start,
    status,
    step,
    stepIndex,
  };
}
