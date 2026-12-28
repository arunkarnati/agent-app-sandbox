import { postAgentDeveloperTool } from "@/lib/server/postAgentDeveloperTool";

export async function POST(request: Request) {
  return postAgentDeveloperTool(
    request,
    "/debug/tools/decompile-snapshot",
    "Start the Agent API to convert an A2UI snapshot to Express.",
  );
}
