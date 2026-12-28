/**
 * @typedef {object} SmokePromptAction
 * @property {string} id
 * @property {"action"} kind
 * @property {string} action
 *
 * @typedef {object} SmokePromptRequest
 * @property {string} id
 * @property {"prompt"} kind
 * @property {string} prompt
 * @property {string[]} checks
 * @property {SmokePromptCriterion[]} [criteria]
 *
 * @typedef {{source: "subagent-trace", id: string, label: string} | {source: "a2ui-surface", id: string, label: string, catalogId?: string, surfaceId?: string} | {source: "tool-calls", id: string, label: string, toolNames: string[]}} SmokePromptCriterion
 *
 * @typedef {SmokePromptAction | SmokePromptRequest} SmokePromptStep
 *
 * @typedef {object} SmokePromptGroup
 * @property {string} id
 * @property {string} title
 * @property {string} [probeId]
 * @property {string} [setup]
 * @property {string} [note]
 * @property {SmokePromptStep[]} steps
 */

export const smokePromptIntro =
  "Start the services listed by the selected probe and configure GOOGLE_API_KEY as described in the root README. These prompts call Gemini; use synthetic content only. Check behavior and tool use rather than exact wording.";

/** @type {SmokePromptGroup[]} */
export const smokePromptGroups = [
  {
    id: "a2ui-macros",
    title: "Expand an A2UI macro on the server",
    probeId: "a2ui-macros",
    setup: "Open /probes/a2ui-macros.",
    steps: [
      {
        id: "synthetic-status-macro",
        kind: "prompt",
        prompt: "Show the synthetic status for SAMPLE-1 using the A2UI macro.",
        checks: [
          'The model-authored Express source calls SyntheticStatusCard("SAMPLE-1").',
          "Inference operations show the macro call before server expansion.",
          "Expanded operations contain BasicCatalog Card, Column, and Text components with Sample Item and Ready.",
          "Server validation succeeds and the rendered surface displays Sample Item with Ready status.",
        ],
      },
    ],
  },
  {
    id: "subagent-listing-brief",
    title: "Delegate listing research to a subagent",
    probeId: "subagent-listing-brief",
    setup: "Open /probes/subagent-listing-brief.",
    steps: [
      {
        id: "subagent-listing-brief",
        kind: "prompt",
        prompt:
          "Use the listing research subagent to write a concise factual brief for LISTING-1 from sample-sale-listings-v1, then show it as an A2UI card.",
        checks: [
          "Inspector > Agent flow shows demo_agent delegating to listing_research_agent.",
          "The child agent calls get_synthetic_sale_listing and returns a factual summary marked synthetic.",
          "Inspector > Agent catalog marks the parent's delegate_listing_research and render_summary_surface tools as called this turn.",
          "The parent renders the child result as an A2UI card in the probe preview.",
        ],
        criteria: [
          {
            id: "delegated-listing-lookup",
            source: "subagent-trace",
            label: "Parent delegation, child listing lookup, and synthetic result",
          },
          {
            id: "parent-tools",
            source: "tool-calls",
            label: "Parent delegation and surface render tools were called",
            toolNames: ["delegate_listing_research", "render_summary_surface"],
          },
          {
            id: "a2ui-result",
            source: "a2ui-surface",
            label: "A2UI surface activity was emitted",
          },
        ],
      },
    ],
  },
  {
    id: "listing-brief-skill",
    title: "Load an agent skill for listing research",
    probeId: "listing-brief-skill",
    setup: "Open /probes/listing-brief-skill.",
    steps: [
      {
        id: "listing-brief",
        kind: "prompt",
        prompt:
          "Use the listing-brief skill to write a concise, factual brief for LISTING-1 from sample-sale-listings-v1 and show it as an A2UI card.",
        checks: [
          "The agent calls load_agent_skill, get_synthetic_sale_listing, then render_summary_surface.",
          "The brief uses the validated artifact fields and identifies the record as synthetic.",
          "The A2UI card renders in the probe preview.",
          "The agent does not invent listing details or load an unallowlisted skill.",
        ],
      },
    ],
  },
  {
    id: "mcp-apps",
    title: "Render an MCP App inside chat",
    probeId: "mcp-apps",
    setup: "Open /probes/mcp-apps and start Agent API plus Agent Tools MCP.",
    steps: [
      {
        id: "mcp-apps-render-and-interact",
        kind: "prompt",
        prompt:
          "Show the synthetic status for SAMPLE-1 using the MCP App. Then explain that the rendered card came from a local MCP UI resource.",
        checks: [
          "Inspector > Agent catalog shows show_synthetic_status called for this turn.",
          "The shared chat renders the Synthetic Status App in an iframe and shows SAMPLE-1 with Ready status.",
          "Click Change sample status in the app; it calls show_synthetic_status through the host and displays Needs review.",
          "The ordinary MCP tools probe still discovers and directly calls the MCP server through its Next.js route.",
        ],
      },
    ],
  },
  {
    id: "browser-action",
    title: "Run a browser-side agent tool",
    probeId: "frontend-tool-action",
    steps: [
      {
        id: "status-card",
        kind: "prompt",
        prompt:
          "Update the browser-side status card to say ‘Synthetic action completed.’",
        checks: [
          "The card changes in the page.",
          "The frontend tool changes local React state only.",
        ],
      },
    ],
  },
  {
    id: "a2ui-v1",
    title: "Generate an A2UI surface in chat",
    probeId: "a2ui-chat-and-preview",
    setup: "Open /probes/a2ui-chat-and-preview and select BasicCatalog.",
    steps: [
      {
        id: "direct-surface",
        kind: "prompt",
        prompt:
          "Create a visual summary card for a synthetic demo with a short title, one-sentence summary, and status.",
        checks: [
          "The generated surface renders in this probe's dedicated preview.",
          "The inspector shows v1.0 operations using the sandbox BasicCatalog.",
          "The surface renders in the dedicated preview and the shared chat activity renderer.",
        ],
      },
    ],
  },
  {
    id: "ag-ui-runtime-boundary",
    title: "Trace AG-UI events across CopilotKit Runtime",
    probeId: "ag-ui-runtime-boundary",
    setup: "Open /probes/ag-ui-runtime-boundary.",
    steps: [
      {
        id: "runtime-boundary-first-run",
        kind: "prompt",
        prompt:
          "Use A2UI Express to create a visual summary for a synthetic demo with a short title, one-sentence summary, and status.",
        checks: [
          "The page captures the same run ID at both boundaries.",
          "The Agent API to CopilotKit Runtime timeline shows upstream events as they arrive, while the CopilotKit Runtime to Browser timeline shows client-observed events.",
          "Selecting an event chip reveals that boundary's payload, and the input snapshot shows the messages sent to the backend.",
        ],
      },
      {
        id: "runtime-boundary-follow-up",
        kind: "prompt",
        prompt:
          "Use A2UI Express to update the same synthetic demo's status to Ready while keeping its existing title and summary.",
        checks: [
          "Run 2 · Follow-up shows its own input message snapshot and paired event timelines.",
          "Comparing the A2UI-related upstream and client events shows what CopilotKit Runtime forwards to the browser.",
          "Reloading this tab restores the captured run, message snapshot, and both event timelines.",
        ],
      },
    ],
  },
  {
    id: "direct-ag-ui-backend",
    title: "Connect directly to a local AG-UI backend",
    probeId: "direct-ag-ui-backend",
    setup:
      "Start a local AG-UI backend that returns A2UI v1.0 output, set AG_UI_BACKEND_URL in apps/web/.env.local, and open /probes/direct-ag-ui-backend.",
    steps: [
      {
        id: "direct-ag-ui-backend-run",
        kind: "prompt",
        prompt:
          "Using only these synthetic facts, create one A2UI v1.0 status card titled 'Local backend check', with summary 'Direct AG-UI connection works' and status 'Connected'. Do not call external data tools. Emit the A2UI surface.",
        checks: [
          "The shared chat receives a successful response and renders the card with the supplied title, summary, and status.",
          "Inspector > Events shows a v1.0 createSurface operation for the expected catalog and main-surface-id, followed by the card operations.",
          "The run uses the probe's dedicated backend URL; AGENT_URL and the sandbox Agent API routes remain unchanged.",
        ],
        criteria: [
          {
            id: "direct-backend-a2ui-surface",
            source: "a2ui-surface",
            label: "A2UI v1.0 activity declares the expected catalog and surface",
            catalogId: "https://example.test/a2ui/catalogs/direct-ag-ui-backend/v1",
            surfaceId: "main-surface-id",
          },
        ],
      },
    ],
  },
  {
    id: "human-in-the-loop-approval",
    title: "Approve or reject an agent tool call",
    probeId: "human-in-the-loop",
    setup: "Open /probes/human-in-the-loop.",
    steps: [
      {
        id: "approval-accept",
        kind: "prompt",
        prompt:
          "Call propose_demo_status_change with status Ready now. Start the approval request in the UI; do not ask me in chat.",
        checks: [
          "The agent pauses with an approval request and the displayed status remains Draft.",
          "The AG-UI trace shows the interrupted run before any tool result is emitted.",
        ],
      },
      {
        id: "approval-confirm",
        kind: "action",
        action: "Click Approve in the Human-in-the-loop approval panel.",
      },
      {
        id: "approval-resume",
        kind: "prompt",
        prompt: "What is the synthetic demo status now?",
        checks: [
          "The status changes to Ready only after approval resumes the run and emits the tool result.",
          "The follow-up uses the same probe thread and the agent reports Ready from its tool result.",
        ],
      },
      {
        id: "approval-reject-request",
        kind: "prompt",
        prompt:
          "Call propose_demo_status_change with status Blocked now. Start the approval request in the UI; do not ask me in chat.",
        checks: [
          "The approval panel appears while the displayed status remains Ready.",
        ],
      },
      {
        id: "approval-reject",
        kind: "action",
        action: "Click Reject in the Human-in-the-loop approval panel.",
      },
      {
        id: "approval-reject-check",
        kind: "prompt",
        prompt: "Was the status change applied?",
        checks: [
          "The status remains Ready and the agent says the requested change was rejected.",
          "The event trace includes the rejection/resume path and no successful status-change tool result for Blocked.",
        ],
      },
    ],
  },
  {
    id: "a2ui-express-v10",
    title: "Generate and inspect an A2UI Express surface",
    probeId: "a2ui-chat-and-preview",
    setup: "Open /probes/a2ui-chat-and-preview.",
    steps: [
      {
        id: "express-surface",
        kind: "prompt",
        prompt:
          "Use A2UI Express to create a visual summary for a synthetic demo with a short title, one-sentence summary, and status.",
        checks: [
          "The latest A2UI activity renders in both the chat transcript and dedicated surface preview.",
          "The inspector shows the Express source and compiled messages.",
          "The two v1.0 updates are ordered: structure first, then data.",
          "Run 1 appears in the live trace with its input message snapshot and streamed AG-UI events.",
        ],
      },
      {
        id: "express-surface-follow-up",
        kind: "prompt",
        prompt:
          "Use A2UI Express to update the same synthetic demo's visual summary status to Ready while keeping its existing title and summary.",
        checks: [
          "Run 2 · Follow-up appears selected in the live trace.",
          "Run 2's input snapshot includes the previous A2UI activity and the new user prompt.",
          "Run 2's AG-UI event timeline and selected event payload update while the rendered surface shows the latest status.",
        ],
      },
    ],
  },
  {
    id: "a2ui-custom-catalog-v10",
    title: "Render A2UI with the synthetic Label catalog",
    probeId: "a2ui-custom-catalog",
    setup: "Open /probes/a2ui-chat-and-preview and select Synthetic Label catalog.",
    steps: [
      {
        id: "custom-catalog-label",
        kind: "prompt",
        prompt:
          "Use this probe's custom A2UI catalog to create a greeting label that says Hello and has the accessible label Greeting. Use A2UI Express.",
        checks: [
          "The tool result reports the synthetic catalog ID and valid: true with no validation errors.",
          "The A2UI activity and preview render the Label component with visible text Hello and accessible name Greeting.",
          "The assistant response describes the generated Label values and matches the surface it emits.",
          "The live trace shows the run input and emitted AG-UI activity.",
        ],
      },
    ],
  },
  {
    id: "a2ui-express-update-adapter",
    title: "Adapt an A2UI Express snapshot into updates",
    probeId: "a2ui-express-update-adapter",
    setup: "Open /probes/a2ui-express-update-adapter.",
    note: "Synthetic single-run snapshot/adapter probe; it does not test follow-up edits, run production application code, or use the production validator. Use the A2UI Express follow-up edits probe for cross-run updates.",
    steps: [
      {
        id: "compile-adapt-validate-render",
        kind: "prompt",
        prompt:
          'Use A2UI Express with a data binding to render one Label that says Hello from the adapter probe and has accessible name Greeting. Bind text with root = Label($/message, ariaLabel="Greeting") and assign $/message = "Hello from the adapter probe". Keep the assistant response aligned with the Label.',
        checks: [
          "The trace shows model Express compiled into a complete snapshot containing createSurface.",
          "The adapter output contains updateComponents and updateDataModel only.",
          "Sandbox update-only validation reports valid: true for main-surface-id and the synthetic catalog.",
          "The AG-UI activity contains the same update-only operations; chat and trace preview each create their own surface before applying them.",
          "The chat activity and trace preview both render the Label text Hello from the adapter probe with accessible name Greeting.",
          "The page identifies the probe as synthetic and sandbox-only.",
        ],
      },
      {
        id: "manage-saved-runs",
        kind: "action",
        action:
          "Open Run workspace. In Manage, save the current run with a distinct name, export it as JSON, import that file, then delete both saved copies. In Replay, select a saved run, inspect the rendered preview, move between events, and start and pause replay.",
        checks: [
          "Manage lists the saved run after saving and after importing the JSON copy.",
          "Export downloads a JSON file, and deleting each copy removes it from the list.",
          "Replay shows the selected run's rendered preview and event controls; playback makes no agent call.",
          "Manage explains that saved runs stay in this browser and are not uploaded or synced.",
        ],
      },
    ],
  },
  {
    id: "a2ui-express-incremental",
    title: "Test targeted A2UI Express follow-up updates",
    probeId: "a2ui-express-incremental",
    setup:
      "Open /probes/a2ui-express-incremental and use the same Chat for all four prompts.",
    note: "Experimental synthetic sandbox probe. The SDK supplies Express instructions and compiles model-authored update scopes directly; no backend target diff runs. This is not production application code or the product catalog. Remove after the comparison decision.",
    steps: [
      {
        id: "express-incremental-initial-surface",
        kind: "prompt",
        prompt:
          'Use render_incremental_express_surface to populate the existing empty surface with a Text component ID status bound to /status, and set /status to "Ready".',
        checks: [
          "The tool result reports mode initial; the model uses surface(update=true), and the SDK emits updateComponents plus updateDataModel without createSurface.",
          "The cumulative surface shows Ready.",
        ],
      },
      {
        id: "express-incremental-data-edit",
        kind: "prompt",
        prompt:
          'Use render_incremental_express_surface to change only /status to "Connected". Keep the existing component structure.',
        checks: [
          "The model uses surface(update=true), and the SDK emits updateDataModel for /status without updateComponents.",
          "The cumulative surface shows Connected.",
        ],
      },
      {
        id: "express-incremental-add-child",
        kind: "prompt",
        prompt:
          'Use render_incremental_express_surface to add a Text with ID notice after status that says "Verified". Keep status unchanged.',
        checks: [
          "The model uses surface(update=true); the SDK emits root with its new child reference and defines notice.",
          "The emitted operations omit the unchanged status component, and the surface shows Connected followed by Verified.",
        ],
      },
      {
        id: "express-incremental-remove-child",
        kind: "prompt",
        prompt:
          "Use render_incremental_express_surface to remove notice and keep status unchanged.",
        checks: [
          "The SDK emits an update to root that removes notice from its child references; there is no component-delete operation.",
          "The surface shows Connected only; the old notice definition may remain unreachable in renderer state.",
        ],
      },
    ],
  },
  {
    id: "a2ui-express-page-builder",
    title: "Build and revise a page with A2UI Express",
    probeId: "a2ui-express-page-builder",
    setup:
      "Open /probes/a2ui-express-page-builder, start a fresh chat, and use the same thread for both prompts.",
    note: "Synthetic sandbox probe. The page-builder agent orchestrates its tools; nested designers author section-scoped or targeted Direct-update Express. New-page fills compile against the scaffold and follow-up edits compile against SDK-replayed history. The BasicCatalog stands in for production catalog and does not run production application code or its validator.",
    steps: [
      {
        id: "express-page-builder-build",
        kind: "prompt",
        prompt:
          'Create a new page with two sections: Greeting containing exactly "Hello", and Status containing exactly "Ready". Use the page-building workflow.',
        checks: [
          "A scaffold activity appears before the section fills, with root and stable section_1/section_2 wrappers.",
          "Each section has its own Express source and direct update operations; the SDK applies them to the existing scaffold without root remapping.",
          "Section fills pass BasicCatalog renderer-state validation, and the final review returns scoped corrections or no changes.",
          "The cumulative surface shows Greeting / Hello and Status / Ready.",
        ],
      },
      {
        id: "express-page-builder-follow-up",
        kind: "prompt",
        prompt:
          'Add a card after both sections that says "Hello world". Keep the Greeting and Status sections unchanged, and use A2UI Express.',
        checks: [
          "The follow-up trace shows prior SDK renderer state, targeted Express, and directly compiled A2UI updates.",
          "The emitted update adds the new card and updates root children without resending unchanged section subtrees or diffing a complete target.",
          "The same surface shows Greeting / Hello, Status / Ready, and Hello world in order.",
        ],
      },
    ],
  },
  {
    id: "template-hydration",
    title: "Hydrate an A2UI template generated by the model",
    probeId: "a2ui-template-cache",
    setup: "Open /probes/a2ui-template-cache and select Reuse from process cache.",
    note: "Choose a listing from the backend-populated ID and title dropdown and select a generated or authored template to render different artifact data through the same card flow. Generated and authored templates use separate process-local caches that reset when the backend restarts. The generated path calls a nested model designer on a miss; the authored path compiles fixed backend source. Use the preview controls to compare flex/grid parents and narrow/wide container widths within the supported viewport range.",
    steps: [
      {
        id: "template-reset",
        kind: "action",
        action:
          "Restart the backend and reload the page to clear its cache and start a fresh chat.",
      },
      {
        id: "template-prepare",
        kind: "prompt",
        prompt:
          "Use a model-generated reusable A2UI template with key sale-listing-card and description ‘compact sale-listing detail card’ to render record LISTING-1 from backend artifact sample-sale-listings-v1. Load the listing data from that artifact; do not invent or restate the field values.",
        checks: [
          "One sale-listing card shows the LISTING-1 record values from the backend artifact and the Model-generated template label.",
          "In Inspector > Agent catalog, render_cached_template is marked as called for this turn.",
          "Inspector > Template cache > Fresh data identifies sample-sale-listings-v1 and LISTING-1 as the source artifact and record.",
          "The Express source binds the sale-listing fields and template_source without containing listing values.",
          "The Template cache panel shows a generated sale-listing-card template, a cache miss, one designer invocation, and one compilation.",
        ],
      },
      {
        id: "template-new-chat",
        kind: "action",
        action:
          "Reload the page while keeping the backend running. This starts a fresh chat while preserving the backend's in-memory template cache.",
      },
      {
        id: "template-hydrate",
        kind: "prompt",
        prompt:
          "Reuse the sale-listing-card template with the same description ‘compact sale-listing detail card’ to render record LISTING-2 from backend artifact sample-sale-listings-v1. Load the listing data from that artifact.",
        checks: [
          "One sale-listing card shows the LISTING-2 record values and keeps the Model-generated template label.",
          "In Inspector > Agent catalog, render_cached_template is marked as called for this turn.",
          "Inspector > Template cache > Fresh data identifies LISTING-2 as the current source record.",
          "The same sale-listing-card cache entry reports a hit, and designer and compiler invocation counts stay at one.",
        ],
      },
    ],
  },
  {
    id: "authored-template-hydration",
    title: "Hydrate an A2UI template authored by the backend",
    probeId: "a2ui-template-cache",
    setup: "Open /probes/a2ui-template-cache and select Reuse from process cache.",
    steps: [
      {
        id: "authored-template-reset",
        kind: "action",
        action:
          "Restart the backend and reload the page to clear its cache and start a fresh chat.",
      },
      {
        id: "authored-template-prepare",
        kind: "prompt",
        prompt:
          "Use the backend-authored sale-listing template to render record LISTING-1 from backend artifact sample-sale-listings-v1. Load the listing data from that artifact; do not invent or restate the field values.",
        checks: [
          "One sale-listing card shows the LISTING-1 record values from the backend artifact and the Backend-authored template label.",
          "In Inspector > Agent catalog, render_authored_template is marked as called for this turn.",
          "Inspector > Template cache > Fresh data identifies sample-sale-listings-v1 and LISTING-1 as the source artifact and record.",
          "The Template cache panel identifies authored-sale-listing and reports a miss, one compilation, and zero designer invocations.",
        ],
      },
      {
        id: "authored-template-new-chat",
        kind: "action",
        action:
          "Reload the page while keeping the backend running. This starts a fresh chat while preserving the backend's in-memory template cache.",
      },
      {
        id: "authored-template-hydrate",
        kind: "prompt",
        prompt:
          "Reuse the backend-authored sale-listing template to render record LISTING-2 from backend artifact sample-sale-listings-v1. Load the listing data from that artifact.",
        checks: [
          "One sale-listing card shows the LISTING-2 record values with the Backend-authored template label.",
          "In Inspector > Agent catalog, render_authored_template is marked as called for this turn.",
          "Inspector > Template cache > Fresh data identifies LISTING-2 as the current source record.",
          "The authored-sale-listing cache reports a hit; compilation stays at one and designer invocations stay at zero.",
        ],
      },
    ],
  },
  {
    id: "saved-template-persistence",
    title: "Save and render a reusable A2UI template",
    probeId: "a2ui-template-cache",
    setup: "Open /probes/a2ui-template-cache and select Save reusable structure.",
    note: "The Agent API seeds two synthetic starter templates when this page loads. First render a starter without an agent prompt; then create, save, and rehydrate your own v1.0 surface. Inspect the Surface preview beside the controls. Only reusable structure and binding paths are stored; hydration values are supplied separately.",
    steps: [
      {
        id: "saved-template-starter",
        kind: "action",
        action:
          "In Render saved structure, choose Starter: Project status card. Confirm the hydration JSON is prefilled, then click Render / redraw surface. Inspect the Surface preview for Juniper Workspace, the summary, and Ready for review. Change the status to Blocked and render again to confirm the preview updates.",
        checks: [
          "The starter's required binding paths match its JSON keys.",
          "The Surface preview renders the A2UI card and redraws with the changed status.",
          "The status message confirms that structure and hydration data were sent separately.",
        ],
      },
      {
        id: "saved-template-v10",
        kind: "prompt",
        prompt:
          "Use A2UI Express to create a v1.0 visual summary card for a synthetic demo with title Harbor Workspace, one-sentence summary Ready for a review, and status Draft.",
        checks: [
          "The chat renders an A2UI v1.0 summary card and the Save current surface panel shows its surface ID.",
        ],
      },
      {
        id: "saved-template-save-and-redraw",
        kind: "action",
        action:
          "In Save current surface, enter Harbor summary and click Save template structure. The saved template becomes selected. In Render saved structure, inspect its required bindings, change the status value in the JSON, and click Render / redraw surface.",
        checks: [
          "The save confirmation says the structure was saved and that chat data values were excluded.",
          "The saved template appears in the selector with the v1.0 catalog and its required data paths.",
          "The Surface preview shows Harbor Workspace with the newly entered status value.",
          "The rendered result comes from the dedicated preview and does not require replaying the chat prompt.",
        ],
      },
    ],
  },
  {
    id: "a2ui-run-replay",
    title: "Replay an A2UI chat thread",
    probeId: "a2ui-run-replay",
    setup: "Open /probes/a2ui-run-replay.",
    note: "The built-in fixture is synthetic and requires no model or backend call. Saved runs use this browser's IndexedDB; exported JSON files remain local files and should not be committed. Replay uses a separate read-only view and never calls the agent or changes the active chat thread.",
    steps: [
      {
        id: "replay-fixture",
        kind: "action",
        action:
          "Select ‘Synthetic Express summary thread’ and confirm the Cedar Workspace card renders. Use Previous, Next, and Play from start to move through the recorded messages; check the A2UI payload and Express source inspector tabs as they become available.",
      },
      {
        id: "replay-save-import",
        kind: "action",
        action:
          "Run a prompt in this probe's chat sidebar, save the current probe chat with a distinct run name, reload the page, and confirm it remains selectable. Export it, import the downloaded JSON, select the imported copy, and verify the sidebar's active conversation is unchanged while the replay view advances. Delete the saved copies when finished.",
      },
    ],
  },
  {
    id: "a2ui-activity-snapshots",
    title: "Replay and inspect each A2UI activity",
    probeId: "a2ui-run-replay",
    setup:
      "Open /probes/a2ui-run-replay and choose Activities and snapshots under Replay stages.",
    note: "The built-in recording replays without a backend. Save a thread from this probe's chat to add it to this browser's replay library; playback is read-only and reconstructs one surface state per activity prefix.",
    steps: [
      {
        id: "a2ui-activity-snapshots-create",
        kind: "prompt",
        prompt:
          "Use A2UI Express to create a visual summary for a synthetic demo with a short title, one-sentence summary, and status.",
        checks: [
          "The active probe chat contains one A2UI activity with a rendered summary surface.",
        ],
      },
      {
        id: "a2ui-activity-snapshots-save-first",
        kind: "action",
        action:
          "Save the current chat as Activity snapshots create, let the selected thread finish replaying, and inspect its activity payload beside the resulting surface.",
      },
      {
        id: "a2ui-activity-snapshots-follow-up",
        kind: "prompt",
        prompt:
          "Use A2UI Express to update the same synthetic demo's status to Ready while keeping its existing title and summary.",
        checks: [
          "The active probe chat now contains a follow-up A2UI activity that keeps the existing title and summary and changes status to Ready.",
        ],
      },
      {
        id: "a2ui-activity-snapshots-save-follow-up",
        kind: "action",
        action:
          "Save the current chat as Activity snapshots follow-up and let the selected thread finish replaying.",
      },
      {
        id: "a2ui-activity-snapshots-follow-up-check",
        kind: "action",
        action:
          "Compare both activity rows and their resulting surfaces. Confirm the first surface shows the original status; the second preserves the title and summary and shows status Ready. Use the controls to step and play through ordinary messages too.",
      },
    ],
  },
];

export function getSmokePromptGroupsForProbe(probeId) {
  return smokePromptGroups.filter((group) => group.probeId === probeId);
}
