import { Suspense } from "react";
import {
  ListingBriefSkillGuidance,
  ListingBriefSkillProbe,
  type ListingBriefSkillMetadata,
} from "@/components/probes/ListingBriefSkillProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { agentUrl } from "@/lib/server/agentUrl";

export const instant = false;

interface SkillRegistryResponse {
  skills: ListingBriefSkillMetadata[];
}

async function ListingBriefSkillWorkspace() {
  let skill: ListingBriefSkillMetadata | undefined;
  let error: string | undefined;

  try {
    const result = await fetchJsonResponse<SkillRegistryResponse>(
      new URL("/debug/skills", agentUrl),
      { cache: "no-store" },
      "Could not load the Agent API skill registry.",
    );

    skill = result.skills.find((item) => item.name === "listing-brief");
    if (!skill) {
      throw new Error("The backend did not report the listing-brief skill.");
    }
  } catch (loadError) {
    error =
      loadError instanceof Error
        ? loadError.message
        : "Could not load the backend skill registry.";
  }

  return (
    <ProbeWorkspace
      probeId="listing-brief-skill"
      serviceDependencies={["agent-api"]}
      guidance={<ListingBriefSkillGuidance skill={skill} error={error} />}
    >
      <ListingBriefSkillProbe />
    </ProbeWorkspace>
  );
}

export default function ListingBriefSkillProbePage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-6 text-sm text-slate-500">
          Loading skill information…
        </p>
      }
    >
      <ListingBriefSkillWorkspace />
    </Suspense>
  );
}
