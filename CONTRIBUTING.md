# Contributing

Keep tracked changes small, typed, and focused on one generic experiment. Code,
docs, tests, prompts, fixtures, and checks in the repository must use generic,
synthetic data. Keep product-, company-, and business-specific checks,
experiments, test scripts and inputs, workflows, prompts, schemas, service
details, credentials, and captured results in ignored local storage: use
app-owned `.local/` for configuration and profiles, and root `scratch/` for
ad hoc work. Generic reusable tests and fixtures may be tracked. Never commit
personal data, machine-specific paths, local environment files, or saved agent
runs.

## Contents

- [General implementation](#general-implementation)
- [Modularity and reuse](#modularity-and-reuse)
- [Readability and comments](#readability-and-comments)
- [Frontend](#frontend)
- [Backend](#backend)
- [Structural search with ast-grep](#structural-search-with-ast-grep)
- [Choosing a code check](#choosing-a-code-check)
- [Tests](#tests)
- [Pull requests](#pull-requests)

## General implementation

- Keep network calls, persistence, and new dependencies limited to what an
  experiment needs.
- Keep error handling explicit at service boundaries; do not swallow failures.
- Format with the repository tools instead of hand-formatting around them.

## Modularity and reuse

- Give each module one clear responsibility and owner. Keep a feature's routes,
  UI, adapters, and configuration close to that feature unless another real
  consumer needs the code.
- Reuse code when it removes actual duplication or gives multiple consumers a
  stable shared contract. Avoid general-purpose frameworks, extra layers, and
  configuration added only for hypothetical future use.
- Keep shared modules neutral. Translate feature- or provider-specific data
  into a small typed contract at the boundary; keep provider paths,
  authentication, schemas, and protocol interpretation in the provider that
  owns them. Follow the [connector guide](docs/integrations/connector-authoring.md)
  for service workbenches.
- Keep dependency direction deliberate. Shared presentation may be composed
  by features; shared code should not import a feature to reach its data,
  state, or implementation details.
- Prefer explicit registration and capability selection over name-based
  branching or implicit discovery when adding a feature to a shared surface.

## Readability and comments

- Prefer descriptive names, narrow functions, and direct control flow. Validate
  input near its boundary, return early for invalid state, and keep the main
  operation easy to scan.
- Do not nest ternary expressions. Use early returns, `if`/`else` or `switch`
  branches, or a small named helper/component to make each condition explicit.
- Group related statements together. Use blank lines to separate distinct
  logical blocks when they improve scanning; do not add them mechanically.
- Add comments to explain why a non-obvious choice exists, a constraint that
  code alone cannot show, or a cross-layer interaction. Do not restate what a
  line or function already says. Keep comments next to the code they explain
  and update or remove them when that behavior changes.
- For standalone Node.js scripts under `scripts/`, add a concise top-of-file
  comment with the exact command used to run the script. Prefer the package
  script when one exists, and keep the comment in sync with it.
- Use types and small named helpers to make data transformations and boundary
  behavior clear. Avoid comments as a substitute for a clear interface.

## Frontend

- Keep TypeScript strict; avoid `any` and type public props, tool inputs, and
  API boundaries.
- Use React and Next.js conventions already present in the app. Add client
  components only when browser state or interaction requires them.
- Keep each component focused on one coherent interaction or presentation.
  Separate components or hooks when they have distinct state, lifecycle, or
  side-effect boundaries.
- Keep route files and catalog entries as small composition points. Put
  reusable presentation in shared components and workflow behavior beside the
  route or feature that owns it.
- Run the frontend checks listed in the root README before submitting.

## Backend

- Add type annotations to route handlers, tools, and nontrivial helpers.
- When an agent tool wraps backend logic, give the helper and tool distinct
  names that describe their roles. Name the helper for its operation (for
  example, `prepare_cached_template`) and keep the tool name for the
  agent-facing action (for example, `render_cached_template`); avoid using an
  import alias only to resolve a name collision.
- Validate external input at the boundary with Pydantic/FastAPI types; keep
  deterministic demo behavior simple and local.
- Read configuration from environment variables. Never log or commit secrets.
- Run the backend checks listed in the root README before submitting.

## Structural search with ast-grep

Use the `ast-grep` CLI for one-off searches or refactors where code shape
matters, such as finding hook calls across probes. Start with a search:

```sh
ast-grep run -l typescript -p 'useAgent($$$ARGS)' apps/web/src
ast-grep run -l tsx -p '<ProbeWorkspace $$$ARGS>' apps/web/src/app/probes
```

`run` is for ad hoc search or rewrite; use `scan` with a checked-in rule only
when the repository needs to enforce a recurring structural constraint. Use
`-l tsx` for JSX/TSX files. The CLI is an agent/developer tool, not part of the
app runtime.

## Choosing a code check

Prefer TypeScript types, Oxlint, or focused validation when they already
express the constraint. Add a maintained ast-grep rule only when a recurring
structural constraint is not covered well by those tools; do not add
ast-grep configuration, dependencies, or CI checks just to make one search.

## Tests

- Add tests for deterministic contracts, input boundaries, persistence, protocol
  compatibility, privacy-sensitive behavior, or a concrete regression that is
  likely to recur.
- A test should add a distinct automated signal. Avoid tests that only restate
  fixture contents, assert trivial presentation details, or duplicate a
  stronger contract test at another boundary.
- Keep tests deterministic and local. Use the smoke prompts for manual,
  model-backed workflows; add network-dependent or end-to-end test machinery
  only when the task requires it.
- Prefer a focused regression case over broad test scaffolding or extra test
  dependencies.

## Pull requests

- Explain the concept or behavior changed and keep the diff limited to it.
- Include the checks you ran and their results.
- Update the root README or owning service/feature guide when setup or behavior
  changes. Update smoke prompts when a probe's manual scenario changes.

See the root [README](README.md#code-quality) for exact check commands and
[team sharing and public release preparation](docs/public-release-checklist.md)
for handoff criteria, content, and history review.
