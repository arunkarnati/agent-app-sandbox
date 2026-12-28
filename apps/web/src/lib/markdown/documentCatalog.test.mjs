import assert from "node:assert/strict";
import test from "node:test";
import { resolveMarkdownLink } from "./documentCatalog.ts";

test("document links resolve from the source file and retain sections and queries", () => {
  assert.equal(
    resolveMarkdownLink("README.md", "docs/architecture.md#local-observability"),
    "/docs/architecture.md#local-observability",
  );
  assert.equal(
    resolveMarkdownLink(
      "docs/integrations/agent-api.md",
      "../architecture.md?view=compact#applications-and-services",
    ),
    "/docs/architecture.md?view=compact#applications-and-services",
  );
});

test("links to root and service READMEs use their guide pages", () => {
  assert.equal(
    resolveMarkdownLink("services/agent-api/README.md", "../../README.md#code-quality"),
    "/service-guides/web#code-quality",
  );
  assert.equal(
    resolveMarkdownLink("README.md", "services/agent-tools-mcp/README.md"),
    "/service-guides/agent-tools-mcp",
  );
});

test("app routes, same-page fragments, and external URLs retain their destinations", () => {
  for (const href of [
    undefined,
    "",
    "/probes/subagent-listing-brief",
    "#prerequisites",
    "https://example.com/guide.md#setup",
    "//example.com/guide",
    "mailto:example@example.com",
  ]) {
    assert.equal(resolveMarkdownLink("README.md", href), href);
  }
});

test("files and directories outside the document catalog use repository URLs", () => {
  assert.equal(
    resolveMarkdownLink("README.md", "CONTRIBUTING.md#tests"),
    "https://github.com/arunkarnati/agent-stack-sandbox/blob/main/CONTRIBUTING.md#tests",
  );
  assert.equal(
    resolveMarkdownLink("README.md", "fixtures/a2ui/snapshots/"),
    "https://github.com/arunkarnati/agent-stack-sandbox/tree/main/fixtures/a2ui/snapshots/",
  );
  assert.equal(
    resolveMarkdownLink(
      "docs/architecture.md",
      "../apps/web/src/app/probes/%28interactive%29/mcp-apps/page.tsx",
    ),
    "https://github.com/arunkarnati/agent-stack-sandbox/blob/main/apps/web/src/app/probes/%28interactive%29/mcp-apps/page.tsx",
  );
});
