import { UseAgentUpdate, useAgent, useCopilotKit } from "@copilotkit/react-core/v2";

export function useAgentPromptRunner() {
  const { agent, isReady } = useAgent({
    updates: [
      UseAgentUpdate.OnMessagesChanged,
      UseAgentUpdate.OnStateChanged,
      UseAgentUpdate.OnRunStatusChanged,
    ],
  });
  const { copilotkit } = useCopilotKit();

  async function runPrompt(prompt: string) {
    if (!isReady) {
      throw new Error("The agent is not ready yet.");
    }

    if (agent.isRunning) {
      throw new Error("The agent is already running.");
    }

    agent.addMessage({
      id: crypto.randomUUID(),
      role: "user",
      content: prompt,
    });
    await copilotkit.runAgent({ agent });
  }

  return {
    agentId: agent.agentId,
    isReady,
    isRunning: agent.isRunning,
    messages: agent.messages,
    runPrompt,
    state: agent.state,
    threadId: agent.threadId,
  };
}
