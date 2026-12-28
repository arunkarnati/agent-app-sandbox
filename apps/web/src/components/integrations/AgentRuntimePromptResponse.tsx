import { useState } from "react";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { createAgentRuntimeActivity } from "@/components/integrations/agentRuntimeWorkbenchSupport";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import type { SetAgentRuntimeActivity } from "@/components/integrations/agentRuntimeWorkbenchSupport";

interface AgentRuntimePromptResponseProps {
  isBusy: boolean;
  setIsBusy: Dispatch<SetStateAction<boolean>>;
  setActivity: SetAgentRuntimeActivity;
}

export function AgentRuntimePromptResponse({
  isBusy,
  setIsBusy,
  setActivity,
}: AgentRuntimePromptResponseProps) {
  const [prompt, setPrompt] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const submittedPrompt = prompt.trim();
    if (!submittedPrompt || isBusy) {
      return;
    }

    setIsBusy(true);
    setActivity(createAgentRuntimeActivity("Sending read-only prompt…"));

    try {
      const payload = await fetchJsonResponse<unknown>(
        "/api/integrations/agent-runtime",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "prompt-response", prompt: submittedPrompt }),
        },
        "Could not get a response from the configured agent runtime.",
      );
      if (
        !payload ||
        typeof payload !== "object" ||
        !("response" in payload) ||
        typeof payload.response !== "string"
      ) {
        throw new Error("The runtime returned an invalid prompt response.");
      }

      setActivity({
        ...createAgentRuntimeActivity("Response received"),
        output: payload.response,
        runResponse: { response: payload.response },
      });
    } catch (cause) {
      setActivity(
        createAgentRuntimeActivity(
          "Prompt request failed",
          cause instanceof Error
            ? cause.message
            : "Could not get a response from the configured agent runtime.",
        ),
      );
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="text-lg font-semibold">Read-only prompt</h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Send a prompt through a provider operation that does not create a session, run,
        or event stream.
      </p>
      <form onSubmit={handleSubmit} className="mt-5 grid gap-3">
        <label
          htmlFor="agent-runtime-prompt"
          className="grid gap-2 text-sm font-medium text-slate-800"
        >
          Prompt
          <textarea
            id="agent-runtime-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={3000}
            rows={5}
            required
            placeholder="Ask a read-only question. Use synthetic values when examples are needed."
            disabled={isBusy}
            className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal leading-6 text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          />
        </label>
        <button
          type="submit"
          disabled={!prompt.trim() || isBusy}
          className="justify-self-start rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-800 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {isBusy ? "Sending…" : "Send prompt"}
        </button>
      </form>
    </article>
  );
}
