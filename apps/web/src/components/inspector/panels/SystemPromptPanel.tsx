import { useEffect, useState } from "react";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";

type PromptResponse = { system_prompt?: string; error?: string };

export function SystemPromptPanel() {
  const [result, setResult] = useState<PromptResponse>();

  useEffect(() => {
    let cancelled = false;

    fetchJsonResponse<PromptResponse>(
      "/api/inspector/system-prompt",
      { cache: "no-store" },
      "Could not load the system prompt.",
    )
      .then((body) => {
        if (!cancelled) setResult(body);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setResult({
            error: error instanceof Error ? error.message : "Could not load prompt.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (result?.error) {
    return <p className="text-sm text-amber-800">{result.error}</p>;
  }

  return (
    <pre className="max-h-96 overflow-auto rounded-lg bg-slate-950 p-4 text-left text-xs leading-5 text-slate-100">
      {result?.system_prompt ?? "Loading prompt…"}
    </pre>
  );
}
