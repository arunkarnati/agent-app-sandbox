import { connect } from "node:net";
import { resolve } from "node:path";
import { SERVICE_CATALOG } from "../services/serviceCatalog";
import { detachedServiceProcess } from "./detachedServiceProcess";
import { sessionServiceProcess } from "./sessionServiceProcess";
import { SERVICE_LAUNCH_CONFIG } from "./serviceLaunchConfig";
import {
  ServiceProcessError,
  type ProcessState,
  type ServiceProcess,
} from "./serviceProcess";

const MCP_HEALTH_URL = "http://127.0.0.1:8000/healthz";
const MCP_STARTUP_TIMEOUT_MS = 90_000;
// The documented Next.js launch command runs from apps/web.
const REPOSITORY_ROOT = resolve(process.cwd(), "../..");
const serviceProcesses = new Map<string, ServiceProcess>();
for (const [id, config] of Object.entries(SERVICE_LAUNCH_CONFIG)) {
  if (!config) continue;
  serviceProcesses.set(
    id,
    config.lifetime === "persistent"
      ? detachedServiceProcess(resolve(REPOSITORY_ROOT, "apps/web/.local/services", id))
      : sessionServiceProcess(id),
  );
}

export async function isServiceReachable(host: string, port: number): Promise<boolean> {
  return new Promise((resolveReachable) => {
    const socket = connect({ host, port });
    const timeout = setTimeout(() => socket.destroy(), 800);

    socket.once("connect", () => {
      clearTimeout(timeout);
      socket.destroy();
      resolveReachable(true);
    });
    socket.once("error", () => {
      clearTimeout(timeout);
      resolveReachable(false);
    });
    socket.once("close", () => {
      clearTimeout(timeout);
      resolveReachable(false);
    });
  });
}

export async function getManagedService(id: string) {
  const service = SERVICE_CATALOG.find((item) => item.id === id);
  if (!service) throw new ServiceProcessError(`Unknown service: ${id}`);

  const managed = await serviceProcesses.get(id)?.status();
  const reachable = await isServiceReachable(service.host, service.port);
  let state: ProcessState | "external" = managed?.state ?? "stopped";
  if (managed?.active) {
    if (state === "running" && !reachable) state = "starting";
  } else if (reachable) {
    state = service.launchable ? "external" : "running";
  }
  return {
    state,
    managed: managed?.active ?? false,
    reachable,
    ...(managed?.active && managed.pid ? { pid: managed.pid } : {}),
    logs: managed?.logs ?? [],
    ...(managed?.error ? { error: managed.error } : {}),
    ...(managed?.exitCode !== undefined ? { exitCode: managed.exitCode } : {}),
  };
}

export async function startService(id: string): Promise<void> {
  const service = SERVICE_CATALOG.find((item) => item.id === id);
  const config = SERVICE_LAUNCH_CONFIG[id];
  const controller = serviceProcesses.get(id);
  if (!service?.launchable || !config || !controller) {
    throw new ServiceProcessError("This service cannot be started from the sandbox.");
  }
  if (await isServiceReachable(service.host, service.port)) {
    throw new ServiceProcessError(
      "This service is already responding. Stop it from the process that started it.",
    );
  }
  if (id === "mcp-inspector") await ensureMcpServiceReady();
  await controller.start(
    config.command,
    config.args,
    resolve(/* turbopackIgnore: true */ REPOSITORY_ROOT, config.directory),
    config.environment?.(),
  );
}

export async function stopService(id: string): Promise<void> {
  const controller = serviceProcesses.get(id);
  if (!controller) {
    throw new ServiceProcessError("This service cannot be stopped from the sandbox.");
  }
  await controller.stop();
}

async function isMcpServiceHealthy(): Promise<boolean> {
  try {
    const response = await fetch(MCP_HEALTH_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    const body = (await response.json()) as {
      status?: string;
      tools?: unknown[];
    };

    return response.ok && body.status === "ok" && Boolean(body.tools?.length);
  } catch {
    return false;
  }
}

async function ensureMcpServiceReady(): Promise<void> {
  if (await isMcpServiceHealthy()) {
    return;
  }

  const managed = await getManagedService("agent-tools-mcp");
  const managedActive =
    managed.managed && ["starting", "running"].includes(managed.state);

  if (managed?.state === "stopping") {
    throw new ServiceProcessError(
      "Agent Tools MCP is stopping; wait for it to stop before launching Inspector.",
    );
  }

  if (!managedActive) {
    const service = SERVICE_CATALOG.find((item) => item.id === "agent-tools-mcp");
    if (!service) {
      throw new ServiceProcessError(
        "Agent Tools MCP is missing from the service catalog.",
      );
    }

    if (await isServiceReachable(service.host, service.port)) {
      throw new ServiceProcessError(
        "Port 8000 is responding, but Agent Tools MCP did not pass its health check.",
      );
    }

    await startService("agent-tools-mcp");
  }

  const startedAt = Date.now();
  while (Date.now() - startedAt < MCP_STARTUP_TIMEOUT_MS) {
    if (await isMcpServiceHealthy()) {
      return;
    }

    const current = await getManagedService("agent-tools-mcp");
    if (current?.state === "error" || current?.state === "stopped") {
      throw new ServiceProcessError(
        "Agent Tools MCP stopped before becoming healthy. Check its dashboard card for startup output.",
      );
    }

    await new Promise((resolveDelay) => setTimeout(resolveDelay, 1000));
  }

  throw new ServiceProcessError(
    "Agent Tools MCP did not become healthy within 90 seconds.",
  );
}
