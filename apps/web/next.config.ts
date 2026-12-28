import type { NextConfig } from "next";
import { resolve } from "node:path";

const REPOSITORY_ROOT = resolve(process.cwd(), "../..");

const nextConfig: NextConfig = {
  // Allow local dev-server requests when the app is opened through 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingRoot: REPOSITORY_ROOT,
  outputFileTracingIncludes: {
    "/api/diagrams/[diagramId]": [
      "../../diagrams/*.mmd",
      "../../docs/diagrams/*.mmd",
      "../../services/agent-tools-mcp/diagrams/*.mmd",
    ],
    "/docs/[...slug]": ["../../docs/**/*.md"],
    "/service-guides/[serviceId]": [
      "../../README.md",
      "../../services/agent-api/README.md",
      "../../services/agent-tools-mcp/README.md",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
