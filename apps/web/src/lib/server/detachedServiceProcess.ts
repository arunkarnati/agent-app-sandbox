import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { ServiceProcessError, type ServiceProcess } from "./serviceProcess";
import { readServiceOutput } from "./serviceProcessOutput.ts";

const execFileAsync = promisify(execFile);
const ProcessRecord = z.object({
  pid: z.number().int().positive(),
  identity: z.string().min(1),
  version: z.literal(2).optional(),
});

declare global {
  var detachedServiceOperations: Set<string> | undefined;
}

async function processIdentity(
  pid: number,
  legacy = false,
): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync(
      "ps",
      ["-ww", "-p", String(pid), "-o", "lstart=", "-o", legacy ? "command=" : "pgid="],
      {
        timeout: 1500,
        env: { ...process.env, LC_ALL: "C" },
      },
    );
    return stdout.trim() || undefined;
  } catch (error) {
    if ((error as { code?: number }).code === 1) return undefined;
    throw error;
  }
}

// Start time and process group survive exec in service-owned shell launchers.
// Older Jaeger records retain their command-based identity until their next start.
export function detachedServiceProcess(directory: string): ServiceProcess {
  const recordPath = join(directory, "process.json");
  const logPath = join(directory, "output.log");

  async function exclusive(action: () => Promise<void>) {
    const operations = (globalThis.detachedServiceOperations ??= new Set());
    if (operations.has(recordPath))
      throw new ServiceProcessError("A service action is already in progress.");
    operations.add(recordPath);
    try {
      await action();
    } finally {
      operations.delete(recordPath);
    }
  }

  async function readRecord() {
    try {
      return ProcessRecord.parse(JSON.parse(await readFile(recordPath, "utf8")));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  }

  async function status() {
    const record = await readRecord();
    if (!record) return undefined;
    const active = await isActive(record);
    return {
      pid: record.pid,
      active,
      state: active ? ("running" as const) : ("error" as const),
      logs: await readServiceOutput(logPath),
      ...(!active ? { error: `Service exited. Check ${logPath}.` } : {}),
    };
  }

  async function isActive(record: z.infer<typeof ProcessRecord>) {
    return (
      (await processIdentity(record.pid, record.version !== 2)) === record.identity
    );
  }

  async function start(
    command: string,
    args: readonly string[],
    cwd: string,
    environment?: NodeJS.ProcessEnv,
  ) {
    if (process.platform === "win32") {
      throw new ServiceProcessError(
        "Persistent service controls require macOS or Linux.",
      );
    }
    if ((await status())?.active) {
      throw new ServiceProcessError("The service is already running.");
    }
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const output = await open(logPath, "w", 0o600);
    const child = spawn(/* turbopackIgnore: true */ command, [...args], {
      cwd,
      env: environment,
      detached: true,
      stdio: ["ignore", output.fd, output.fd],
    });
    try {
      await once(child, "spawn");
      if (!child.pid)
        throw new ServiceProcessError("The service did not provide a process ID.");
      const identity = await processIdentity(child.pid);
      if (!identity)
        throw new ServiceProcessError(
          "The service exited during startup. Check its output log.",
        );
      const temporaryPath = `${recordPath}.tmp`;
      await writeFile(
        temporaryPath,
        JSON.stringify({ pid: child.pid, identity, version: 2 }),
        {
          mode: 0o600,
        },
      );
      await rename(temporaryPath, recordPath);
      child.unref();
    } catch (error) {
      child.kill("SIGTERM");
      throw error;
    } finally {
      await output.close();
    }
  }

  async function stop() {
    const record = await readRecord();
    if (!record || !(await isActive(record))) {
      throw new ServiceProcessError(
        "The service is no longer owned by this sandbox; refusing to stop it.",
      );
    }
    process.kill(-record.pid, "SIGTERM");
    const deadline = Date.now() + 2500;
    while (Date.now() < deadline) {
      if (!(await isActive(record))) {
        await rm(recordPath, { force: true });
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (await isActive(record)) process.kill(-record.pid, "SIGKILL");
    // Keep the record until the process exits so a replacement is never adopted.
    const killDeadline = Date.now() + 1500;
    while (Date.now() < killDeadline) {
      if (!(await isActive(record))) {
        await rm(recordPath, { force: true });
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new ServiceProcessError("The service did not stop. Check its output log.");
  }

  return {
    status,
    start: (command, args, cwd, environment) =>
      exclusive(() => start(command, args, cwd, environment)),
    stop: () => exclusive(stop),
  };
}
