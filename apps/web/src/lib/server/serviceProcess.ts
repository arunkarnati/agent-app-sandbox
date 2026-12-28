export type ProcessState = "starting" | "running" | "stopping" | "stopped" | "error";

export class ServiceProcessError extends Error {}

export interface ServiceProcessSnapshot {
  state: ProcessState;
  active: boolean;
  pid?: number;
  logs: string[];
  error?: string;
  exitCode?: number | null;
}

export interface ServiceProcess {
  status: () => Promise<ServiceProcessSnapshot | undefined>;
  start: (
    command: string,
    args: readonly string[],
    cwd: string,
    environment?: NodeJS.ProcessEnv,
  ) => Promise<void>;
  stop: () => Promise<void>;
}
