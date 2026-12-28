import { loadA2UISnapshotFixtureCatalog } from "@/lib/server/a2uiSnapshotFixtures";

export async function GET() {
  try {
    return Response.json(await loadA2UISnapshotFixtureCatalog(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Unable to load A2UI snapshot fixtures.", error);
    return Response.json(
      {
        error:
          "Unable to load A2UI snapshot fixtures. Check the fixture directory and retry.",
      },
      { status: 500 },
    );
  }
}
