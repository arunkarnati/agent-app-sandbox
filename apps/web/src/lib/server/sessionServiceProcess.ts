import { spawn, type ChildProcess } from "node:child_process";
import {
  ServiceProcessError,
  type ProcessState,
  type ServiceProcess,
} from "./serviceProcess";
import {
  PROCESS_LOG_LINE_LIMIT,
  sanitizeServiceOutput,
} from "./serviceProcessOutput.ts";

interface SessionProcess {
  child: ChildProcess;
  state: ProcessState;
  logs: string[];
  error?: string;
  exitCode?: number | null;
}

declare global {
  var sessionServiceRegistry:
    | {
        processes: Map<string, SessionProcess>;
        exitHandlerInstalled: boolean;
      }
    | undefined;
}

function registry() {
  const state = (globalThis.sessionServiceRegistry ??= {
    processes: new Map(),
    exitHandlerInstalled: false,
  });
  if (!state.exitHandlerInstalled) {
    process.once("exit", () => {
      for (const managed of state.processes.values()) {
        if (
          managed.child.pid &&
          managed.state !== "stopped" &&
          managed.state !== "error"
        ) {
          try {
            process.kill(
              process.platform === "win32" ? managed.child.pid : -managed.child.pid,
              "SIGTERM",
            );
          } catch {
            // The process group may already have exited.
          }
        }
      }
    });
    state.exitHandlerInstalled = true;
  }
  return state.processes;
}

export function sessionServiceProcess(serviceId: string): ServiceProcess {
  return {
    async status() {
      const managed = registry().get(serviceId);
      if (!managed) return undefined;
      return {
        state: managed.state,
        active: managed.state !== "stopped" && managed.state !== "error",
        pid: managed.child.pid,
        logs: managed.logs,
        error: managed.error,
        exitCode: managed.exitCode,
      };
    },
    async start(command, args, cwd, environment) {
      const processes = registry();
      const previous = processes.get(serviceId);
      if (previous && ["starting", "running", "stopping"].includes(previous.state)) {
        throw new ServiceProcessError(
          "This service is already managed by the sandbox.",
        );
      }
      const child = spawn(/* turbopackIgnore: true */ command, [...args], {
        cwd,
        env: environment,
        detached: process.platform !== "win32",
        stdio: ["ignore", "pipe", "pipe"],
      });
      const managed: SessionProcess = { child, state: "starting", logs: [] };
      processes.set(serviceId, managed);
      const append = (chunk: Buffer) => {
        managed.logs = [
          ...managed.logs,
          ...sanitizeServiceOutput(chunk.toString("utf8")),
        ].slice(-PROCESS_LOG_LINE_LIMIT);
      };
      child.stdout?.on("data", append);
      child.stderr?.on("data", append);
      child.once("spawn", () => {
        managed.state = "running";
      });
      child.once("error", (error) => {
        managed.state = "error";
        managed.error = error.message;
        managed.logs = [...managed.logs, error.message].slice(-PROCESS_LOG_LINE_LIMIT);
      });
      child.once("exit", (code) => {
        managed.exitCode = code;
        if (managed.state !== "stopping" && code !== 0) {
          managed.state = "error";
          managed.error = `Process exited with code ${code ?? "unknown"}.`;
          managed.logs = [...managed.logs, managed.error].slice(
            -PROCESS_LOG_LINE_LIMIT,
          );
        } else managed.state = "stopped";
      });
    },
    async stop() {
      const managed = registry().get(serviceId);
      if (!managed || managed.state === "stopped" || managed.state === "error") {
        throw new ServiceProcessError("This service was not started by the sandbox.");
      }
      managed.state = "stopping";
      const pid = managed.child.pid;
      if (!pid) {
        managed.child.kill("SIGTERM");
        return;
      }
      try {
        process.kill(process.platform === "win32" ? pid : -pid, "SIGTERM");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
        managed.state = "stopped";
        return;
      }
      await new Promise<void>((resolveStop) => {
        const forceStop = setTimeout(() => {
          try {
            process.kill(process.platform === "win32" ? pid : -pid, "SIGKILL");
          } catch {
            /* The process group may already have exited. */
          }
          resolveStop();
        }, 2500);
        managed.child.once("exit", () => {
          clearTimeout(forceStop);
          resolveStop();
        });
      });
    },
  };
}
