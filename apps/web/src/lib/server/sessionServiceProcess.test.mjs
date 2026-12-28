import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";

const execFileAsync = promisify(execFile);

test("a session-scoped service stops when its owner exits", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sandbox-session-service-"));
  let pid;
  try {
    const moduleUrl = new URL("./sessionServiceProcess.ts", import.meta.url).href;
    const script = `
      import { sessionServiceProcess } from ${JSON.stringify(moduleUrl)};
      import { writeFile } from "node:fs/promises";
      const owner = sessionServiceProcess("synthetic-inspector");
      await owner.start(process.execPath, ["-e", "setInterval(() => {}, 1000)"], process.argv[1]);
      await writeFile(process.argv[1] + "/pid", String((await owner.status()).pid));
      process.exit(0);
    `;
    await execFileAsync(
      process.execPath,
      ["--input-type=module", "-e", script, directory],
      { timeout: 10_000 },
    );
    pid = Number(await readFile(join(directory, "pid"), "utf8"));
    let stopped = false;
    for (let attempt = 0; attempt < 20; attempt++) {
      try {
        const { stdout } = await execFileAsync("ps", [
          "-p",
          String(pid),
          "-o",
          "stat=",
        ]);
        if (stdout.trim().startsWith("Z")) {
          stopped = true;
          break;
        }
      } catch (error) {
        if (error.code !== 1) throw error;
        stopped = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(stopped, true);
  } finally {
    if (pid) {
      try {
        process.kill(-pid, "SIGTERM");
      } catch {
        /* Already stopped. */
      }
    }
    await rm(directory, { recursive: true, force: true });
  }
});
