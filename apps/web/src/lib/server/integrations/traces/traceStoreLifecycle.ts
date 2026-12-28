import { SERVICE_CATALOG } from "../../../services/serviceCatalog";
import { getManagedService, startService, stopService } from "../../serviceManager";

declare global {
  var jaegerTraceResetting: boolean | undefined;
}

export async function clearJaegerTraces(): Promise<{
  cleared: boolean;
  ready: boolean;
  error?: string;
}> {
  if (globalThis.jaegerTraceResetting) {
    return { cleared: false, ready: false, error: "Jaeger is already being reset." };
  }
  globalThis.jaegerTraceResetting = true;
  let cleared = false;
  try {
    const status = await getManagedService("jaeger");
    if (!status.managed || status.state !== "running" || !status.reachable) {
      throw new Error(
        "Clear all traces requires a running Jaeger started by this sandbox. Start it from Required services; externally started processes cannot be restarted here.",
      );
    }
    const service = SERVICE_CATALOG.find((item) => item.id === "jaeger");
    if (!service) throw new Error("Jaeger is missing from the service catalog.");

    await stopService("jaeger");
    const stopDeadline = Date.now() + 5_000;
    while (Date.now() < stopDeadline) {
      const current = await getManagedService("jaeger");
      if (!current.managed && !current.reachable) {
        cleared = true;
        break;
      }
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 100));
    }
    if (!cleared) throw new Error("Jaeger did not stop. Check its dashboard card.");

    await startService("jaeger");
    const readyDeadline = Date.now() + 20_000;
    while (Date.now() < readyDeadline) {
      const current = await getManagedService("jaeger");
      if (current?.state === "error" || current?.state === "stopped") {
        throw new Error(
          "Traces were cleared, but Jaeger failed to restart. Check its dashboard card.",
        );
      }
      try {
        const response = await fetch(new URL("/api/v3/services", service.endpoint), {
          cache: "no-store",
          signal: AbortSignal.timeout(1500),
        });
        if (response.ok) return { cleared: true, ready: true };
      } catch {
        // The new process may not have opened its query endpoint yet.
      }
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 200));
    }
    throw new Error(
      "Traces were cleared, but Jaeger is not ready. Check its dashboard card.",
    );
  } catch (cause) {
    return {
      cleared,
      ready: false,
      error: cause instanceof Error ? cause.message : "Could not reset Jaeger.",
    };
  } finally {
    globalThis.jaegerTraceResetting = false;
  }
}
