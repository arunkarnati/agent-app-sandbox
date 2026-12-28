import type { ComponentType } from "react";
import { A2UIPlaygroundLab } from "./spaces/A2UIPlaygroundLab";
import {
  PLAYGROUND_SPACE_METADATA,
  type PlaygroundSpaceId,
} from "./playgroundSpaceMetadata";

export type PlaygroundSpaceDefinition = (typeof PLAYGROUND_SPACE_METADATA)[number] & {
  component: ComponentType;
};

const PLAYGROUND_SPACE_COMPONENTS: Record<PlaygroundSpaceId, ComponentType> = {
  "a2ui-lab": A2UIPlaygroundLab,
};

export const PLAYGROUND_SPACES: PlaygroundSpaceDefinition[] =
  PLAYGROUND_SPACE_METADATA.map((space) => ({
    ...space,
    component: PLAYGROUND_SPACE_COMPONENTS[space.id],
  }));
