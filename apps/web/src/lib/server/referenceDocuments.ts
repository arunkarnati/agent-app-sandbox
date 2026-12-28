import "server-only";

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { REFERENCE_DOCUMENTS } from "@/lib/markdown/documentCatalog";

const REPOSITORY_ROOT = resolve(process.cwd(), "../..");

export async function getReferenceDocument(sourcePath: string) {
  if (!REFERENCE_DOCUMENTS.some((path) => path === sourcePath)) {
    return undefined;
  }

  const markdown = await readFile(
    resolve(/* turbopackIgnore: true */ REPOSITORY_ROOT, sourcePath),
    "utf8",
  );
  return { sourcePath, markdown };
}
