import type { Message } from "@ag-ui/client";

const RUN_SCENARIO_EVENT = "agent-stack:run-probe-scenario";

export type ProbeScenarioRunRequest = {
  prompt: string;
  resolve: (messages: Message[]) => void;
  reject: (error: unknown) => void;
};

export function runProbeScenarioInFreshThread(prompt: string): Promise<Message[]> {
  return new Promise((resolve, reject) => {
    const event = new CustomEvent<ProbeScenarioRunRequest>(RUN_SCENARIO_EVENT, {
      cancelable: true,
      detail: { prompt, resolve, reject },
    });

    if (window.dispatchEvent(event)) {
      reject(new Error("The shared probe chat is not ready to run this case."));
    }
  });
}

export function listenForProbeScenarioRuns(
  callback: (request: ProbeScenarioRunRequest) => void,
) {
  function handleRequest(event: Event) {
    const request = (event as CustomEvent<ProbeScenarioRunRequest>).detail;
    event.preventDefault();
    callback(request);
  }

  window.addEventListener(RUN_SCENARIO_EVENT, handleRequest);
  return () => window.removeEventListener(RUN_SCENARIO_EVENT, handleRequest);
}
