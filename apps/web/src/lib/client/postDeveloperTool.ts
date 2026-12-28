import { z } from "zod";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";

export async function postDeveloperTool<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  failureMessage: string,
): Promise<T> {
  const payload = await fetchJsonResponse<unknown>(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    failureMessage,
  );

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("The developer tool returned an invalid response.");
  }

  return parsed.data;
}
