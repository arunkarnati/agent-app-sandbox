import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

const integrationMapSchema = z.record(
  z.string(),
  z.object({
    displayName: z.string().trim().min(1).max(80),
    providerKey: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
  }),
);

export async function readIntegrationSettings(
  namespace: string,
  fallback: { displayName: string; providerKey: string },
): Promise<{ displayName: string; providerKey: string }> {
  try {
    const mapPath = join(
      process.cwd(),
      ".local",
      "service-workbench",
      "integration-map.json",
    );
    const map = integrationMapSchema.safeParse(
      JSON.parse(await readFile(mapPath, "utf8")),
    );
    const configured = map.success ? map.data[namespace] : undefined;
    return {
      displayName: configured?.displayName ?? fallback.displayName,
      providerKey: configured?.providerKey ?? fallback.providerKey,
    };
  } catch {
    return fallback;
  }
}
