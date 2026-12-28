"""One synthetic UI-bound MCP tool used by the MCP Apps probe."""

from typing import Literal

from mcp.server.apps import Apps, ResourceCsp

RESOURCE_URI = "ui://agent-stack-sandbox/synthetic-status.html"

SYNTHETIC_STATUS_HTML = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Synthetic status app</title>
    <style>
      :root { color-scheme: light; font: 15px/1.5 system-ui, sans-serif; }
      body { margin: 0; padding: 20px; background: #f8fafc; color: #0f172a; }
      article { max-width: 560px; padding: 20px; border: 1px solid #cbd5e1;
        border-radius: 14px; background: white; }
      .eyebrow { color: #4338ca; font-size: 12px; font-weight: 700;
        letter-spacing: .12em; text-transform: uppercase; }
      h1 { margin: 8px 0; font-size: 22px; }
      #result { white-space: pre-wrap; color: #334155; }
      button { border: 0; border-radius: 8px; padding: 10px 14px;
        background: #4338ca; color: white; font: inherit; cursor: pointer; }
      button:disabled { opacity: .55; cursor: wait; }
      #connection { min-height: 1.5em; color: #64748b; font-size: 13px; }
    </style>
  </head>
  <body>
    <article>
      <p class="eyebrow">MCP App · synthetic data</p>
      <h1>Local sample status</h1>
      <p id="result" role="status">Waiting for the MCP tool result…</p>
      <button id="refresh" type="button" disabled>Change sample status</button>
      <p id="connection" aria-live="polite">Connecting to CopilotKit host…</p>
    </article>
    <script type="module">
      import { App } from "https://esm.sh/@modelcontextprotocol/ext-apps@1.7.5/app-with-deps";

      const result = document.querySelector("#result");
      const refresh = document.querySelector("#refresh");
      const connection = document.querySelector("#connection");
      const app = new App({ name: "Synthetic Status App", version: "1.0.0" });
      let sampleId = "SAMPLE-1";
      let status = "ready";

      app.ontoolinput = ({ arguments: toolArguments }) => {
        sampleId = String(toolArguments?.sample_id ?? sampleId);
        status = toolArguments?.status === "review" ? "review" : "ready";
      };

      app.ontoolresult = (toolResult) => {
        const text = toolResult.content?.find((item) => item.type === "text")?.text;
        result.textContent = text ?? "The local MCP tool returned no text.";
        refresh.disabled = false;
        connection.textContent = "Connected to the local MCP Apps host.";
      };

      refresh.addEventListener("click", async () => {
        refresh.disabled = true;
        connection.textContent = "Calling the local MCP tool through the host…";
        status = status === "ready" ? "review" : "ready";
        try {
          const response = await app.callServerTool({
            name: "show_synthetic_status",
            arguments: { sample_id: sampleId, status },
          });
          const text = response.content?.find((item) => item.type === "text")?.text;
          result.textContent = text ?? "The local MCP tool returned no text.";
          connection.textContent = response.isError
            ? "The local MCP tool reported an error."
            : "Updated through the local MCP Apps host.";
        } catch (error) {
          connection.textContent = error instanceof Error
            ? `Host tool call failed: ${error.message}`
            : "Host tool call failed.";
        } finally {
          refresh.disabled = false;
        }
      });

      app.connect().catch((error) => {
        connection.textContent = error instanceof Error
          ? `Host connection failed: ${error.message}`
          : "Host connection failed.";
      });
    </script>
  </body>
</html>
"""


def create_mcp_app_demo_extension() -> Apps:
    """Register a synthetic tool and its interactive MCP App resource."""

    apps = Apps()
    apps.add_html_resource(
        RESOURCE_URI,
        SYNTHETIC_STATUS_HTML,
        name="Synthetic status app",
        title="Synthetic status app",
        description="An interactive view of a local synthetic status tool.",
        csp=ResourceCsp(resource_domains=["https://esm.sh"]),
    )

    @apps.tool(
        resource_uri=RESOURCE_URI,
        title="Show synthetic status",
        description=(
            "Return one synthetic status record for the MCP Apps probe. "
            "Use sample_id SAMPLE-1 and choose ready or review."
        ),
    )
    def show_synthetic_status(
        sample_id: Literal["SAMPLE-1"] = "SAMPLE-1",
        status: Literal["ready", "review"] = "ready",
    ) -> str:
        """Return a deterministic synthetic status for the interactive card."""

        status_label = "Ready" if status == "ready" else "Needs review"
        return (
            f"Sample: {sample_id}\nStatus: {status_label}\n"
            "Source: local synthetic MCP fixture"
        )

    return apps
