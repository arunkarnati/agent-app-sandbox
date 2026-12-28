---
name: playground-space-authoring
description: >-
  Use when adding or extending a standalone web playground space that previews
  UI or explores local data without an agent or service workflow.
metadata:
  short-description: Add or extend a standalone playground space
---

# Playground space authoring

Implement one focused standalone playground space in the existing selector,
then summarize the files changed and any verification performed.

## Inputs

- **Required:** The preview or local-data interaction the space should support.
  If missing, ask for it before editing.
- **Optional:** Fixture examples, expected UI behavior, and verification
  criteria. Keep example data synthetic.

## Workflow

1. Read `apps/web/AGENTS.md` and `docs/web-space-selection.md`. Inspect
   `apps/web/src/components/playground/playgroundCatalog.ts` and a nearby space.
2. Confirm the core interaction is a standalone preview or local-data workflow
   and does not need agent, protocol, or service context. If it does, use the
   web probe authoring skill; if unclear, ask before choosing.
3. Implement the focused component under
   `apps/web/src/components/playground/spaces/` and register it in
   `playgroundCatalog.ts`. The shared [`/playgrounds`](/playgrounds) route
   already renders the
   selector; do not create a route or duplicate its shell for each space.
4. Keep fixture loading and interaction state with the space. Store generic
   synthetic fixtures in the appropriate `fixtures/` location, validate data at
   its boundary, and reuse shared app components where suitable. Do not add an
   agent or service dependency to a standalone preview.
5. Add manual smoke guidance when needed to make the expected interaction
   reviewable. Follow the owning guides for special verification; do not run
   tests unless the user asks.

This skill may edit the playground component, catalog, fixtures, and focused
smoke documentation needed for the requested space. Stop when the space is
implemented and report the changed files and verification status.
