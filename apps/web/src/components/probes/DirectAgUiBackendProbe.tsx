import Link from "next/link";
import { DirectAgUiBackendSessionStatus } from "./DirectAgUiBackendSessionStatus";
import { DirectAgUiBackendStages } from "./DirectAgUiBackendStages";

export function DirectAgUiBackendProbe() {
  return (
    <section
      aria-labelledby="direct-ag-ui-backend-title"
      className="flex h-full min-h-0 flex-col overflow-hidden"
    >
      <header className="shrink-0 border-b border-slate-200 pb-4">
        <h1 id="direct-ag-ui-backend-title" className="text-2xl font-semibold">
          Connect directly to a local AG-UI backend
        </h1>
      </header>
      <DirectAgUiBackendSessionStatus />
      <DirectAgUiBackendStages />
    </section>
  );
}

export function DirectAgUiBackendBackendGuidance() {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-slate-600">
        Send a CopilotKit run straight to a local AG-UI backend and inspect its response
        in the shared chat and inspector. This does not work with every AG-UI backend
        that supports A2UI. The backend must expose an AG-UI endpoint and emit
        <code> a2ui-surface</code> activities with valid A2UI v1.0 operations. It does
        not go through a product frontend or backend-for-frontend.
      </p>
      <section
        aria-labelledby="direct-ag-ui-backend-setup-title"
        className="rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 id="direct-ag-ui-backend-setup-title" className="text-base font-semibold">
          Start a compatible local backend
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700">
          <li>
            Start a backend that implements the AG-UI protocol and emits valid A2UI v1.0{" "}
            <code>a2ui-surface</code> activities directly in the AG-UI stream. Tool
            calls or tool results that contain A2UI operations are not enough.
            Operations must use this probe&apos;s catalog and surface IDs:
            <code> https://example.test/a2ui/catalogs/direct-ag-ui-backend/v1</code>
            and <code>main-surface-id</code>. Follow the backend&apos;s own setup guide;
            this probe does not start or configure it. In this checkout, see the local
            setup note at <code>scratch/ag-ui-backend/README.md</code>.
          </li>
          <li>
            Confirm the local service is ready before sending a run:
            <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-100">
              <code>
                curl -fsS http://127.0.0.1:8004/healthz{"\n"}
                curl -fsS http://127.0.0.1:8004/readyz
              </code>
            </pre>
          </li>
        </ol>
      </section>
      <section
        aria-labelledby="direct-ag-ui-backend-connect-title"
        className="rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 id="direct-ag-ui-backend-connect-title" className="text-base font-semibold">
          Point this probe at the service
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-700">
          The default probe URL is <code>http://127.0.0.1:8004/</code>. To use another
          endpoint, set the probe-only URL in <code>apps/web/.env.local</code> and
          restart the web app:
        </p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-100">
          <code>AG_UI_BACKEND_URL=http://127.0.0.1:8004/</code>
        </pre>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          This probe uses <code>AG_UI_BACKEND_URL</code>; other probes and Agent API
          diagnostics keep using <code>AGENT_URL</code>. The web app must be able to
          reach this endpoint, and the backend must handle any authentication it needs
          for its own upstream services.
        </p>
      </section>
      <section className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
        <h2 className="text-base font-semibold">Send a prompt in the shared chat</h2>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          Ask the agent to use only the catalog components supplied with the run. The
          supported subset is <code>Card</code>, <code>Column</code>,{" "}
          <code>Divider</code>, <code>Loading</code>, <code>Row</code>,{" "}
          <code>Text</code>, <code>VStack</code>, and <code>Heading</code>. This is
          intentional: the probe does not provide the application's full catalog.
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          This run connects directly to the AG-UI backend; it does not use the sandbox
          Agent API diagnostic endpoints. The injected <code>render_a2ui</code> tool is
          disabled for this probe.
        </p>
        <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-950 p-4 font-mono text-sm leading-6 text-slate-100">
          Create a page with two sections: Greeting containing exactly
          &quot;Hello&quot;, and Status containing exactly &quot;Ready&quot;. Use only
          components and props from the supplied catalog. Stream a scaffold with loading
          placeholders, fill each section, then review the completed page.
        </pre>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold">What to inspect</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">
          <li>
            After a successful run returns supported A2UI output, the shared chat shows
            the agent response and rendered A2UI surface.
          </li>
          <li>
            Expand the Agent Inspector, then choose <strong>Agent state</strong> to view
            the agent ID, readiness, run status, message count, and shared state, or{" "}
            <strong>A2UI payload</strong> to view parsed surface operations captured
            from the chat messages.
          </li>
          <li>
            The workspace stage viewer groups A2UI activities from the current prompt
            turn and shows the final assistant response. It displays data already
            returned to the browser; a successful response still depends on the model
            and the configured backend services.
          </li>
        </ul>
      </section>
      <p className="text-sm leading-6 text-slate-600">
        The sandbox&apos;s separate Agent API diagnostics are in the{" "}
        <Link
          className="font-medium text-indigo-800 underline underline-offset-2"
          href="/integrations/agent-api"
        >
          Agent API workbench
        </Link>
        .
      </p>
    </div>
  );
}
