import "server-only";

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { SERVICE_GUIDE_DOCUMENTS } from "@/lib/markdown/documentCatalog";
import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";

const REPOSITORY_ROOT = resolve(process.cwd(), "../..");

export async function getServiceGuide(serviceId: string) {
  const service = SERVICE_CATALOG.find((candidate) => candidate.id === serviceId);
  if (!service) {
    return undefined;
  }

  const { description, sourcePath } = SERVICE_GUIDE_DOCUMENTS[service.guideId];
  const markdown = await readFile(
    resolve(/* turbopackIgnore: true */ REPOSITORY_ROOT, sourcePath),
    "utf8",
  );

  return { serviceName: service.name, sourcePath, description, markdown };
}
