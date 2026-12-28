# Agent Stack Sandbox Public Release Checklist

Use the shared `prepare-public-release` procedure for the cross-repository
review. The [team handoff](#team-handoff) checks also apply when sharing a
private checkout with teammates. This file records only checks specific to this
sandbox.

## Team handoff

- Confirm a teammate can follow the root [README](../README.md) from a clean
  checkout, run `make setup`, start the required services, and verify one
  synthetic workflow without relying on local workspace files.
- State the host-run prerequisites and platform support. This repository does
  not currently provide a Dockerfile or Dev Container; do not describe it as a
  containerized environment.
- Identify workflows that need a teammate-supplied credential or external
  service. Live Gemini runs require that teammate's own `GOOGLE_API_KEY`; local
  setup and `make check` do not.
- Keep local `.env` files ignored and examples safe to copy. Do not distribute
  shared credentials, local service state, traces, or saved runs.
- Require `make check` to pass before calling the checkout ready for handoff.

## Sandbox checks

- Keep prompts and fixtures synthetic. Do not include product data,
  credentials, private service URLs, or machine-specific filesystem paths.
- Keep all tracked checks, tests, and experiments generic and synthetic. Put
  app-owned configuration and profiles in ignored `.local/` directories. Put
  ad hoc business-specific checks, experiments, test scripts and inputs,
  prompts, and results in ignored repository-root `scratch/`. Generic reusable
  tests and fixtures may remain tracked.
- Keep env examples free of secret values and `.env` files ignored. Do not
  commit exported agent runs, local responses, or traces.
- Keep the root README as the setup overview and source for root-level launch
  commands and shared service lifecycle. Link to service guides for
  service-owned configuration, launch details, and health/readiness semantics;
  do not duplicate those detailed procedures in the root README.
- Keep `docs/agent-smoke-prompts.md` generated from
  `apps/web/src/lib/smokePrompts.mjs`; update the source and regenerate the
  guide when probe scenarios change.
- Keep `CONTRIBUTING.md` focused on the sandbox conventions, checks, and pull
  request expectations.
- Keep smoke prompts synthetic, concise, and focused on observable behavior.

## Public-release owner decisions

- Choose whether to add a `LICENSE` before public release; do not infer one.
- Review personal author metadata and IDE file URLs in Git history. History
  cleanup needs an explicit attribution choice and coordinated rewrite; do not
  force-push it as part of a routine checklist pass.
