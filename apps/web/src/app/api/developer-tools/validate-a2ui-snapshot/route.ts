import { postAgentDeveloperTool } from "@/lib/server/postAgentDeveloperTool";

export async function POST(request: Request) {
  return postAgentDeveloperTool(
    request,
    "/debug/tools/validate-snapshot",
    "Start the Agent API to validate an A2UI snapshot.",
  );
}
