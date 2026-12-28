import { postAgentDeveloperTool } from "@/lib/server/postAgentDeveloperTool";

export async function POST(request: Request) {
  return postAgentDeveloperTool(
    request,
    "/debug/tools/compile-express",
    "Start the Agent API to compile A2UI Express.",
  );
}
