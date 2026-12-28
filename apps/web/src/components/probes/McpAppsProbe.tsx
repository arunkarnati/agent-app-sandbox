export function McpAppsProbe() {
  return (
    <section
      aria-labelledby="mcp-apps-heading"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="shrink-0 max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">
          Model Context Protocol
        </p>
        <h1
          id="mcp-apps-heading"
          className="mt-3 text-3xl font-semibold tracking-tight text-slate-950"
        >
          Render an MCP App inside chat
        </h1>
      </div>
    </section>
  );
}

export function McpAppsGuidance() {
  return (
    <div className="space-y-4">
      <article className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <h2 className="font-semibold text-slate-900">Start both services</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700">
          <li>Start Agent API and Agent Tools MCP using the service controls.</li>
          <li>
            Make sure Agent API has <code>GOOGLE_API_KEY</code> configured.
          </li>
          <li>Wait for both services to report ready, then use the chat sidebar.</li>
        </ol>
      </article>
      <article className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
        <h2 className="font-semibold text-indigo-950">Try this prompt</h2>
        <p className="mt-3 rounded-lg border border-indigo-100 bg-white p-3 text-sm leading-6 text-slate-800">
          Show the synthetic status for SAMPLE-1 using the MCP App. Then explain that
          the rendered card came from a local MCP UI resource.
        </p>
        <p className="mt-3 text-sm leading-6 text-indigo-900">
          In the card, click <strong>Change sample status</strong> to call the same MCP
          tool through the CopilotKit host.
        </p>
      </article>
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950">
        Sandbox only: the tool returns a fixed <code>SAMPLE-1</code> record and toggles
        its in-memory display between Ready and Needs review. It does not read or change
        external data or persist a status.
      </p>
    </div>
  );
}
