import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

const skillOptionSchema = z.object({
  skillId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  label: z.string().min(1).max(120),
});

const profileSchema = z
  .object({
    defaultSkillId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    skills: z.array(skillOptionSchema).min(1).max(30),
    promptLabel: z.string().min(1).max(120),
    promptPlaceholder: z.string().min(1).max(500),
  })
  .superRefine((profile, context) => {
    const skillIds = new Set(profile.skills.map(({ skillId }) => skillId));
    if (skillIds.size !== profile.skills.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Configured skill IDs must be unique.",
        path: ["skills"],
      });
    }
    if (!skillIds.has(profile.defaultSkillId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The default skill must be one of the configured skills.",
        path: ["defaultSkillId"],
      });
    }
  });

export type AgentRuntimeProfile = z.infer<typeof profileSchema>;

export async function readAgentRuntimeProfile(): Promise<
  AgentRuntimeProfile | undefined
> {
  try {
    const profilePath = join(
      process.cwd(),
      ".local",
      "service-workbench",
      "agent-runtime",
      "providers",
      "runtime-a",
      "skill-profile.json",
    );
    const contents = await readFile(profilePath, "utf8");
    const result = profileSchema.safeParse(JSON.parse(contents));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}
