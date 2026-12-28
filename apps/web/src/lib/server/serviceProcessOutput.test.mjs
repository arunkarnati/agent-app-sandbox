import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readServiceOutput } from "./serviceProcessOutput.ts";

test("persisted log tails discard partial lines and redact credentials before exposure", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sandbox-process-output-"));
  try {
    const path = join(directory, "output.log");
    await writeFile(
      path,
      `API_KEY=${"synthetic-secret".repeat(8000)}\nACCESS_TOKEN=synthetic-token\nService ready\n`,
    );
    assert.deepEqual(await readServiceOutput(path), [
      "ACCESS_TOKEN=[redacted]",
      "Service ready",
    ]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
