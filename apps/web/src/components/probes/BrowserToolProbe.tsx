"use client";

import { useFrontendTool } from "@copilotkit/react-core/v2";
import { useState } from "react";
import { z } from "zod";

const browserStatusToolInput = z.object({
  message: z.string().describe("A short status message to show on the page."),
});

export function BrowserToolProbe() {
  const [demoStatus, setDemoStatus] = useState("Ready for a demo action");

  // Register this browser-only tool while its probe is mounted.
  useFrontendTool({
    name: "set_demo_status",
    description:
      "Update the status card in the demo page with a short, harmless status message.",
    parameters: browserStatusToolInput,
    handler: async ({ message }) => {
      setDemoStatus(message);

      return { status: "updated", message };
    },
  });

  return (
    <section
      aria-labelledby="browser-tool-title"
      className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6 shadow-sm"
    >
      <h1 id="browser-tool-title" className="text-2xl font-semibold">
        Run a browser-side agent tool
      </h1>
      <p className="mt-6 rounded-lg bg-white px-4 py-3 text-sm font-medium text-indigo-900">
        {demoStatus}
      </p>
    </section>
  );
}
