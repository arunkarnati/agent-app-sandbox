---
title: Agent Stack Sandbox
description: Repository guidance for coding agents.
---

# Agent Stack Sandbox

## Scope

- This is a standalone playground for Next.js, CopilotKit, AG-UI, FastAPI, and
  Pydantic AI.
- Keep tracked code, docs, tests, prompts, fixtures, and checks generic and
  synthetic. Do not use proprietary, confidential, or personal information.
- Put every product-, company-, or business-specific check, experiment, test
  script or input, workflow, identifier, schema, prompt, endpoint, credential,
  and captured result in ignored local storage. Use app-owned `.local/` for
  configuration and profiles; use root `scratch/` for ad hoc scripts, checks,
  experiments, and results. Keep tracked tests and fixtures generic and
  synthetic. Follow the
  [service workbench boundary](docs/service-workbench.md#tracking-boundary)
  for connector-specific details.
- Keep changes in this repository. Do not import application code from other
  projects.

## Working Rules

- Prefer the smallest clear implementation. Add dependencies or abstractions
  only for a concrete need.
- Optimize for useful, realistic sandbox workflows over strict architectural
  separation. Service or framework coupling and extra shared components are
  acceptable when they make an experiment easier to use or reuse; keep one
  implementation and scope its visibility to the places that benefit.
- Keep experiments small and isolated from the core app. Start with the
  simplest representative end-to-end example, and add workflow complexity only
  when it answers a concrete question.
- Follow [CONTRIBUTING.md](CONTRIBUTING.md) for code conventions.
- Use the [ast-grep CLI guidance](CONTRIBUTING.md#structural-search-with-ast-grep)
  for broad structural searches and refactors.
- Follow the test guidance in [CONTRIBUTING.md](CONTRIBUTING.md); avoid
  low-value or duplicate tests.
- Use [agent smoke prompts](docs/agent-smoke-prompts.md) for synthetic manual
  prompts and expected UI behavior.
- Follow [probe authoring guidance](docs/probe-authoring.md) when adding or
  extending a probe; the shared probe layout owns chat and inspector setup.
- Apply the [space and page independence guidance](docs/space-independence.md)
  when adding or revising a user-facing space or page.
- Follow [app and service organization guidance](docs/app-service-organization.md)
  before planning a new app, service, or shared package.
- When adding a live service connector, use the
  [service integration authoring skill](.agents/skills/service-integration-authoring/SKILL.md)
  and follow its [connector guide](docs/service-workbench.md#add-a-service-connector).
- Use the shared `prepare-public-release` procedure and this
  [sandbox checklist](docs/public-release-checklist.md) when reviewing for
  public release.
- For web app changes, follow [apps/web/AGENTS.md](apps/web/AGENTS.md) and
  read the relevant installed Next.js guide before writing code.

## Checks

Run the web app, shared package, agent API, and MCP service checks in the root
[README](README.md#code-quality).

## Project Guides

- [Project setup and layout](README.md)
- [A2UI snapshot and template-flow fixtures](fixtures/a2ui/README.md)
- [System architecture](docs/architecture.md)
- [Sandbox glossary](docs/glossary.md)
- [Web space selection](docs/web-space-selection.md)
- [Space and page independence guidance](docs/space-independence.md)
- [App and service organization guidance](docs/app-service-organization.md)
- [Project plans](docs/plans/README.md)
- [Service workbench and connector guides](docs/service-workbench.md)
- [Agent API service guide](services/agent-api/README.md)
- [Agent Tools MCP service guide](services/agent-tools-mcp/README.md)
