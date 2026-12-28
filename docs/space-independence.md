# Space and Page Independence Guidance

## Rule

Every directly addressable page must explain and support its own user task
without relying on context from another page or an earlier visit.

Every probe, playground, integration, reference, service guide, and dashboard
workflow is an independent space. A space must be directly addressable and
usable on its own, with its own required inputs, workflow state, and execution
context. Independence is a behavior requirement, not a reason to avoid shared
code: reuse common shells and stateless components, and add a keyed provider,
separate session, or other isolation code when shared infrastructure would
otherwise couple spaces.

- Give the page one clear responsibility and describe its purpose and intended
  outcome near the top.
- Explain the page's inputs, available actions, and what its results mean.
- State required services, configuration, permissions, or local setup where
  they affect whether the page can be used. Show dependency state when the
  shared page shell provides it.
- Name useful related probes, pages, or external tools and link to them when
  they answer an adjacent task. Link relevant local guidance or authoritative
  external references when users need them to proceed or interpret results.
- Make each route loadable directly and initialize the state needed for its
  responsibility. Do not depend on navigation through another page, hidden
  cross-page state, or a shared session unless that relationship is explicit
  and part of the page's purpose.
- Reuse shared navigation, shells, and components for common behavior. Keep
  page-specific explanations, controls, and workflow state with the page that
  owns them.

## Isolate spaces

- A space must initialize and run when opened directly or after a reload. It
  must not require another space to be visited first, and navigation between
  spaces must not transfer hidden state that changes its behavior.
- Scope mutable state to its owning space using a stable space ID. This
  includes agent/thread or run context, drafts, selected fixtures, replay
  state, and browser-persisted values. When the underlying library exposes only
  shared state, add the adapter or provider needed to isolate it.
- Keep each space's execution context and side effects explicit: its agent or
  service connection, required services, and data source must be declared by
  that space. Shared infrastructure such as a service process is fine when it
  is only a dependency and does not merge the spaces' workflow state.
- Share mutable state across spaces only for an explicitly designed,
  user-visible cross-space feature. Name and scope that behavior; it must not
  be required for either space's primary task to work.
- Shared navigation, catalogs, stateless UI, and explicitly global diagnostic
  views may span spaces. They must not become hidden prerequisites or make one
  space's workflow depend on another's state.

Use global navigation for broad route discovery. Use the curated
`RelatedPages` component for a small set of useful next steps between directly
related pages; keep links beside relevant explanations when a specific section
or reference is needed.

## Scope

Apply this guidance to dashboard, probe, integration, reference, playground,
and service-guide pages in Agent Stack Sandbox. Use the sandbox's
`docs/web-space-selection.md` to choose the page's space and
`docs/probe-authoring.md` for probe implementation details.

## Review checklist

- Can a first-time visitor tell what this page does and when to use it?
- Can they complete its main task from a direct visit, with no prior page
  state?
- Does opening, reloading, or switching to this space keep its session,
  selections, drafts, and persisted state separate from other spaces?
- Are any cross-space state or effects explicit, scoped, and optional to each
  space's primary task?
- Are service and setup requirements, available alternatives, and meaningful
  limitations clear on the page?
- Do contextual links lead to useful related workflows, local guidance, or
  authoritative references?
- Does the page own its workflow while reusing shared navigation and common
  components?

## Reason

The sandbox is a collection of independent experiments. Each space should be
understandable and usable on its own, with isolated workflow state and execution
context. Links make adjacent capabilities easy to discover without making
them prerequisites.
