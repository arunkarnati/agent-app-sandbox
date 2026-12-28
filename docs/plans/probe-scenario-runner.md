# Probe scenario runner plan

## Status

Implementation complete; live scenario verification remains.

## Goal

Make selected probe smoke scenarios repeatable and easier to assess by recording
observable evidence from a run and checking deterministic criteria automatically.
Keep human review for qualities that do not have reliable deterministic graders.

## Scope

- **Included:** A small web UI for running one selected synthetic scenario,
  capturing its probe-scoped messages and relevant AG-UI/A2UI evidence, and
  showing criterion results with evidence.
- **Included:** A first scenario that exercises the existing
  browser-to-runtime-to-agent path and can be checked from captured tool calls
  or surface updates.
- **Excluded:** Running the full scenario catalog as a CI release gate, exact
  response-text matching, automated semantic grading, production data, and
  cross-probe conversation history.
- **Excluded:** Replacing the existing manual smoke checklist or the direct
  Pydantic AI evaluation example.

## Current evidence

- `apps/web/src/lib/smokePrompts.mjs` defines synthetic probe scenarios with
  prompt steps and human-readable expected observations.
- `apps/web/src/components/probes/ProbeSmokeChecks.tsx` and
  `SmokePromptScenario.tsx` now run the selected scenario in a fresh
  probe-scoped thread, evaluate structured evidence, and retain separate manual
  confirmations.
- `docs/agent-smoke-prompts.md` is generated from the smoke prompt catalog and
  documents the current manual workflow.
- `services/agent-api/evals/listing_brief.py` demonstrates deterministic checks
  against direct Pydantic AI tool-call messages. It does not exercise the web
  route, CopilotKit Runtime, AG-UI streaming, or A2UI rendering.
- Probe threads expose messages to the browser, and several existing probes
  already derive tool-call, AG-UI, and A2UI evidence from those messages.

## Proposed design

Extend a small, explicitly selected subset of smoke scenarios with structured
criteria alongside their existing human-readable checks. Each criterion should
name an evidence source and the observation to verify, rather than embedding
assertions in prompt text. Initial evidence sources should be limited to what a
probe already exposes, such as tool calls and arguments, AG-UI event types, and
A2UI component or activity updates.

Run the scenario through its probe-scoped CopilotKit session so results reflect
the browser-to-runtime path. Associate every criterion result with the exact
run and captured evidence. Report `passed`, `failed`, or `not evaluated` when
the evidence source is unavailable. Keep subjective observations as explicit
human review items; do not treat a model-generated explanation as proof that a
criterion passed.

Keep results local to the current browser session for the first version. Do
not add server-side run storage or make these checks a CI gate. Retain the
current manual checklist for scenarios that are not yet machine-checkable.

## Implementation sequence

1. Completed: the subagent listing brief scenario uses structured tool-call,
   subagent-trace, and A2UI activity criteria.
2. Completed: each scenario run rotates only its probe's thread.
3. Completed: the smoke-check UI captures messages and shows evidence IDs with
   passed, failed, or not-evaluated results.
4. Completed: manual checks remain separate and unchanged for other scenarios.
5. Next: run the scenario with the local services and browser to verify a
   passing run, a failed criterion, missing evidence, and an agent error.

## Acceptance and verification

- Implemented: a user can launch the selected scenario from its probe and see
  which deterministic criteria passed, failed, or could not be evaluated.
- Each evaluated result links to the observed tool call, event, or A2UI update
  used by the criterion.
- A failed run and missing evidence do not appear as passing criteria.
- Human-review items remain separate from deterministic results, and no score
  claims general correctness or production readiness.
- Existing smoke prompt generation and manual confirmation flows continue to
  work for scenarios without structured criteria.
- No run evidence is sent to a new service or persisted in v1.

## Open decisions

- **First scenario:** Resolved: subagent listing brief.
- **Thread isolation:** Resolved: automatically create a fresh thread scoped to
  the current probe for each run.
- **Result export:** Resolved: no export or persistent storage in v1.
- **Criterion schema:** Resolved for v1: parent tool-call names, the child
  subagent trace/result, and A2UI surface activity. Add further evidence types
  only when another selected scenario needs them.

## Closeout

Before deleting a completed plan:

- Move durable contracts, decisions, operational guidance, and verification
  instructions to their owning docs; update references to those owners.
- Move actionable deferred work to its owning backlog or a separately scoped
  plan. Drop unselected possibilities.
- Remove this plan and its index or cross-document references.

Keep a deferred plan only while it has a clear next action or revisit trigger.
Delete it when the work is dropped or completed.
