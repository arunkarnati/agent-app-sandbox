export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.OBSERVABILITY_ENABLED === "true" &&
    process.env.OTEL_SDK_DISABLED !== "true"
  ) {
    const { registerOTel } = await import("@vercel/otel");
    const agentApiOrigin = process.env.AGENT_URL
      ? new URL(process.env.AGENT_URL).origin
      : "http://127.0.0.1:8003";

    registerOTel({
      serviceName: "agent-stack-sandbox-web",
      instrumentationConfig: {
        fetch: { propagateContextUrls: [agentApiOrigin] },
      },
    });
  }
}
