import "server-only";

export async function forwardJsonResponse(
  response: Response,
  sourceName: string,
  headers?: HeadersInit,
): Promise<Response> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return Response.json(
      { error: `${sourceName} returned an unreadable response.` },
      { status: 502, headers },
    );
  }

  return Response.json(payload, { status: response.status, headers });
}
