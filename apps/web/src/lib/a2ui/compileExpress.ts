import { Catalog, ExpressParser } from "@a2ui/agent";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";

const DEVELOPER_TOOLS_SURFACE_ID = "developer-tools-preview";
const EXPRESS_COMPONENTS = new Set(["Card", "Column", "Text"]);

const EXPRESS_CATALOG = basicCatalog.withEntries(
  [...basicCatalog.components.entries()]
    .filter(([name]) => EXPRESS_COMPONENTS.has(name))
    .map(([, component]) => component),
  [],
);

export async function compileA2UIExpress({
  expressSource,
  sampleData,
  catalogSchema,
}: {
  expressSource: string;
  sampleData: Record<string, unknown>;
  catalogSchema?: Record<string, unknown>;
}): Promise<{ surfaceId: string; operations: A2UIOperation[] }> {
  const catalog = catalogSchema
    ? Catalog.fromJson(catalogSchema, "1.0")
    : EXPRESS_CATALOG;
  const parser = new ExpressParser(catalog, DEVELOPER_TOOLS_SURFACE_ID, "1.0");
  const blocks = parser.unwrap(expressSource).filter((part) => part.type === "a2ui");

  if (blocks.length !== 1) {
    throw new Error("Provide one complete <a2ui> Express block.");
  }

  const operations = parser.compile(blocks[0].a2uiRaw) as A2UIOperation[];
  const createSurface = operations.find(
    (operation) => "createSurface" in operation,
  )?.createSurface;

  if (
    typeof createSurface !== "object" ||
    createSurface === null ||
    Array.isArray(createSurface)
  ) {
    throw new Error("The Express source did not produce an A2UI surface.");
  }

  const surface = createSurface as Record<string, unknown>;
  const existingDataModel = surface.dataModel;
  surface.dataModel = {
    ...(typeof existingDataModel === "object" && existingDataModel !== null
      ? existingDataModel
      : {}),
    ...sampleData,
  };

  return {
    surfaceId: DEVELOPER_TOOLS_SURFACE_ID,
    operations,
  };
}
