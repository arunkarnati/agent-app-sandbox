/**
 * Run: `pnpm --dir apps/web generate:smoke-prompts`
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { smokePromptGroups, smokePromptIntro } from "../src/lib/smokePrompts.mjs";

const outputPath = fileURLToPath(
  new URL("../../../docs/agent-smoke-prompts.md", import.meta.url),
);
function wrap(text, width = 80, initialPrefix = "", continuationPrefix = "") {
  const words = text.split(/\s+/);
  const output = [];
  let line = initialPrefix;

  for (const word of words) {
    const separator = line === initialPrefix || line === continuationPrefix ? "" : " ";
    if (line.length + separator.length + word.length > width) {
      output.push(line);
      line = continuationPrefix + word;
    } else {
      line += separator + word;
    }
  }

  output.push(line);
  return output;
}

function headingSlug(title) {
  return title
    .toLowerCase()
    .replace(/&/g, "-and-")
    .replace(/[^a-z0-9 -]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

const lines = [
  "<!-- artifact-contract: apps/web/scripts/generate-smoke-prompts.mjs -->",
  "",
  "# Agent smoke prompts",
  "",
  "<!--",
  "Generated file. Do not edit manually.",
  "Source: `apps/web/src/lib/smokePrompts.mjs`.",
  "Regenerate with `pnpm --dir apps/web generate:smoke-prompts`.",
  "Generator: `apps/web/scripts/generate-smoke-prompts.mjs`.",
  "-->",
  "",
  ...wrap(smokePromptIntro),
  "",
  "## Contents",
  "",
  ...smokePromptGroups.map(
    (group) => `- [${group.title}](#${headingSlug(group.title)})`,
  ),
  "",
];

for (const group of smokePromptGroups) {
  lines.push(`## ${group.title}`, "");
  if (group.setup) {
    const setup = group.setup.replace(
      /\/probes\/[a-z0-9-]+/g,
      (href) => `[${href}](${href})`,
    );
    lines.push(...wrap(setup), "");
  }

  for (const step of group.steps) {
    if (step.kind === "action") {
      lines.push(...wrap(step.action, 80, "- ", "  "), "");
      continue;
    }

    lines.push(
      "```text",
      ...wrap(step.prompt),
      "```",
      "",
      ...wrap(step.checks.join(" "), 80, "**Checks:** "),
      "",
    );
    if (step.criteria?.length) {
      lines.push(
        "**Automated criteria:**",
        "",
        ...step.criteria.map((criterion) => `- ${criterion.label}`),
        "",
      );
    }
  }

  if (group.note) lines.push(...wrap(group.note), "");
}

lines.push(
  "Exported runs are local artifacts, not reusable fixtures; do not commit them.",
  "",
);
await writeFile(outputPath, lines.join("\n"));
