---
name: web-probe-authoring
description: >-
  Use when adding or extending a web probe for an agent, protocol, or service
  integration in this repository.
metadata:
  short-description: Add or extend a web integration probe
---

# Web probe authoring

Implement one focused integration probe using the repository's shared probe
structure, then summarize the files changed and any verification performed.

## Inputs

- **Required:** The capability or behavior the probe should demonstrate. If
  missing, ask for it before editing.
- **Optional:** Expected UI behavior, synthetic examples, and verification
  criteria. Use the repository smoke prompt conventions when provided.

## Workflow

1. Read `apps/web/AGENTS.md`, `docs/web-space-selection.md`, and
   `docs/probe-authoring.md`. Inspect a nearby probe and the current catalogs.
2. Confirm the workflow needs an agent, protocol, or service integration. If it
   is a standalone preview over local data, use the playground authoring skill;
   if its runtime needs are unclear, ask before choosing.
3. Before adding UI, classify each experience as a main-workspace task or
   read-only inspector context using the placement section in
   `docs/probe-authoring.md`. Put inputs, actions, multi-step tools, and
   task-specific results in the workspace; make inspector tabs conditional on
   the probe IDs that actually produce their data.
4. Keep the route entry small under
   `apps/web/src/app/probes/(interactive)/<probe-name>/`. Put feature behavior
   in a focused component under `apps/web/src/components/probes/` and add one
   entry to `apps/web/src/lib/probes/probeCatalog.ts`. Use the shared layout and
   wrap page content in `ProbeWorkspace` with its catalog ID.
5. Keep probe state and frontend tools scoped to the mounted probe. Add backend
   behavior only when needed, under `services/agent-api/src/agent_api/`. Use
   generic synthetic data and keep fixtures and prompts with their workflow.
   Do not recreate chat, navigation, or the inspector inside the probe.
6. Add a copy-ready scenario to `docs/agent-smoke-prompts.md` when the probe
   needs a manual agent interaction. Verify tab visibility on a relevant probe
   and an unrelated probe, including that irrelevant tabs are absent. Follow
   the owning guides for any special verification; do not run tests unless the
   user asks.

This skill may edit probe code, fixtures, and smoke prompt documentation needed
for the requested probe. Stop when the probe is implemented and report the
changed files and verification status.
