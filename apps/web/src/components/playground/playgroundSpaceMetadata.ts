export const PLAYGROUND_SPACE_METADATA = [
  {
    id: "a2ui-lab",
    title: "A2UI Preview Lab",
    description:
      "Use local fixtures to edit and compile A2UI Express, inspect saved snapshots, or step through a synthetic event stream. These previews do not call an agent, model, or backend service.",
  },
] as const;

export const PLAYGROUND_DIRECTORY_DESCRIPTION =
  "Choose a standalone A2UI preview space. Its editor, snapshots, and synthetic event stream use local data and do not call a model or backend service.";

export type PlaygroundSpaceId = (typeof PLAYGROUND_SPACE_METADATA)[number]["id"];
