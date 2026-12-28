"use client";

export default function AgentReadinessStatus({ isReady }: { isReady: boolean }) {
  return <span>{isReady ? "Ready" : "Not ready"}</span>;
}
