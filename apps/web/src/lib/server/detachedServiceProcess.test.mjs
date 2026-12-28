import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
import { detachedServiceProcess } from "./detachedServiceProcess.ts";

const execFileAsync = promisify(execFile);

test("a detached service outlives its launcher and a new owner can stop it", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sandbox-detached-service-"));
  const owner = detachedServiceProcess(directory);
  try {
    const moduleUrl = new URL("./detachedServiceProcess.ts", import.meta.url).href;
    const script = `
      import { detachedServiceProcess } from ${JSON.stringify(moduleUrl)};
      await detachedServiceProcess(process.argv[1]).start(
        process.execPath, ["-e", "setInterval(() => console.log('synthetic output'), 100)"], process.cwd()
      );
    `;
    // The launcher must actually exit, rather than merely discard its registry.
    await execFileAsync(
      process.execPath,
      ["--input-type=module", "-e", script, directory],
      { timeout: 10_000 },
    );
    const status = await owner.status();
    assert.equal(status?.active, true);
    process.kill(status.pid, 0);
    await owner.stop();
    assert.equal(await owner.status(), undefined);
  } finally {
    if ((await owner.status())?.active) await owner.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("stale process identity cannot stop a live unrelated process", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sandbox-stale-process-"));
  try {
    const owner = detachedServiceProcess(directory);
    await writeFile(
      join(directory, "process.json"),
      JSON.stringify({ pid: process.pid, identity: "stale identity" }),
    );
    assert.equal((await owner.status()).active, false);
    await assert.rejects(owner.stop(), /refusing to stop/);
    process.kill(process.pid, 0);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("separate consumers cannot launch the same service concurrently", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sandbox-concurrent-service-"));
  const owner = detachedServiceProcess(directory);
  try {
    const results = await Promise.allSettled(
      [owner, detachedServiceProcess(directory)].map((consumer) =>
        consumer.start(
          process.execPath,
          ["-e", "setInterval(() => {}, 1000)"],
          directory,
        ),
      ),
    );
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    const rejected = results.find((result) => result.status === "rejected");
    assert.match(rejected.reason.message, /action is already in progress/);
    assert.equal((await owner.status()).active, true);
  } finally {
    if ((await owner.status())?.active) await owner.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("failed spawn does not leave an owned service record", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sandbox-failed-service-"));
  try {
    const owner = detachedServiceProcess(directory);
    await assert.rejects(
      owner.start(join(directory, "missing-binary"), [], directory),
      /ENOENT/,
    );
    assert.equal(await owner.status(), undefined);
    await assert.rejects(readFile(join(directory, "process.json")), /ENOENT/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("ownership survives a shell launcher execing its service", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sandbox-exec-service-"));
  const owner = detachedServiceProcess(directory);
  try {
    await owner.start(
      "/bin/sh",
      [
        "-c",
        'sleep 0.15; exec "$1" -e "setInterval(() => {}, 1000)"',
        "service-launcher",
        process.execPath,
      ],
      directory,
    );
    const before = await owner.status();
    await new Promise((resolve) => setTimeout(resolve, 350));
    const after = await detachedServiceProcess(directory).status();
    assert.equal(after.active, true);
    assert.equal(after.pid, before.pid);
  } finally {
    if ((await owner.status())?.active) await owner.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("legacy Jaeger identity records remain manageable", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sandbox-legacy-process-"));
  const owner = detachedServiceProcess(directory);
  try {
    await owner.start(
      process.execPath,
      ["-e", "setInterval(() => {}, 1000)"],
      directory,
    );
    const { pid } = await owner.status();
    const { stdout } = await execFileAsync(
      "ps",
      ["-ww", "-p", String(pid), "-o", "lstart=", "-o", "command="],
      { env: { ...process.env, LC_ALL: "C" } },
    );
    await writeFile(
      join(directory, "process.json"),
      JSON.stringify({ pid, identity: stdout.trim() }),
    );
    const recovered = detachedServiceProcess(directory);
    assert.equal((await recovered.status()).active, true);
    await recovered.stop();
    assert.equal(await recovered.status(), undefined);
  } finally {
    if ((await owner.status())?.active) await owner.stop();
    await rm(directory, { recursive: true, force: true });
  }
});
