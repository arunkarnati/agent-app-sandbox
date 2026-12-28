"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AgentApiDeveloperTools } from "@/components/integrations/AgentApiDeveloperTools";
import {
  OPEN_A2UI_DEVELOPER_TOOLS_EVENT,
  type OpenA2UIDeveloperToolsEvent,
} from "@/lib/a2ui/developerToolHandoff";
import { ProbeTabs } from "@/components/shared/ProbeTabs";
import { A2UISnapshotPlaygroundSpace } from "./A2UISnapshotPlaygroundSpace";
import { A2UIExpressEditorPlaygroundSpace } from "./A2UIExpressEditorPlaygroundSpace";
import { StreamingA2UIPlaygroundSpace } from "./StreamingA2UIPlaygroundSpace";

const PLAYGROUND_MODES = ["express", "snapshots", "streaming", "tools"] as const;
type PlaygroundMode = (typeof PLAYGROUND_MODES)[number];

function getMode(value: string | null): PlaygroundMode {
  return PLAYGROUND_MODES.find((mode) => mode === value) ?? "express";
}

export function A2UIPlaygroundLab() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedMode = getMode(searchParams.get("mode"));

  useEffect(() => {
    function openA2UITools(event: Event) {
      const request = event as OpenA2UIDeveloperToolsEvent;
      router.replace("/playgrounds/a2ui-lab?mode=tools", { scroll: false });
      request.detail.handled = true;
    }

    window.addEventListener(OPEN_A2UI_DEVELOPER_TOOLS_EVENT, openA2UITools);
    return () =>
      window.removeEventListener(OPEN_A2UI_DEVELOPER_TOOLS_EVENT, openA2UITools);
  }, [router]);
  const tabs = [
    {
      id: "express",
      label: "Express editor",
      content: <A2UIExpressEditorPlaygroundSpace />,
    },
    {
      id: "snapshots",
      label: "Snapshots",
      content: <A2UISnapshotPlaygroundSpace />,
    },
    {
      id: "streaming",
      label: "Streaming",
      content: <StreamingA2UIPlaygroundSpace />,
    },
    {
      id: "tools",
      label: "A2UI tools",
      content: <AgentApiDeveloperTools />,
    },
  ] as const;

  function selectMode(mode: string) {
    const nextMode = getMode(mode);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("mode", nextMode);
    router.replace(`/playgrounds/a2ui-lab?${nextParams.toString()}`, {
      scroll: false,
    });
  }

  return (
    <ProbeTabs
      idPrefix="a2ui-lab"
      label="A2UI playground modes"
      tabs={tabs}
      selectedTabId={selectedMode}
      onSelectedTabIdChange={selectMode}
      mountActiveOnly
    />
  );
}
