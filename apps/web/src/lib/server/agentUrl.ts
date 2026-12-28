const configuredAgentUrl = process.env.AGENT_URL;

if (!configuredAgentUrl) {
  throw new Error(
    "AGENT_URL is required. Set it in apps/web/.env.local, for example: AGENT_URL=http://127.0.0.1:8003/",
  );
}

export const agentUrl = configuredAgentUrl;
