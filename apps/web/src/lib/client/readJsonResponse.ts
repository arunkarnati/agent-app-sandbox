type ApiErrorPayload = {
  detail?: unknown;
  error?: unknown;
};

export function getApiErrorMessage(payload: unknown, fallbackMessage: string): string {
  if (!payload || typeof payload !== "object") return fallbackMessage;

  const body = payload as ApiErrorPayload;
  for (const candidate of [
    body.error,
    body.detail,
    (payload as Record<string, unknown>).message,
  ]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate;
    if (Array.isArray(candidate)) {
      const issue = candidate.find(
        (entry): entry is Record<string, unknown> =>
          !!entry && typeof entry === "object" && !Array.isArray(entry),
      );
      if (typeof issue?.msg === "string") return issue.msg;
    }
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const message = (candidate as Record<string, unknown>).message;
      if (typeof message === "string" && message.trim()) return message;
    }
  }
  return fallbackMessage;
}

export async function readJsonResponse<T>(
  response: Response,
  fallbackMessage: string,
): Promise<T> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    const suffix = ` (HTTP ${response.status}).`;
    throw new Error(
      response.ok
        ? `${fallbackMessage} The server returned an unreadable response.`
        : `${fallbackMessage}${suffix}`,
    );
  }

  if (!response.ok) {
    throw new Error(
      getApiErrorMessage(payload, `${fallbackMessage} (HTTP ${response.status}).`),
    );
  }

  return payload as T;
}

export async function fetchJsonResponse<T>(
  input: RequestInfo | URL,
  init: RequestInit,
  fallbackMessage: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch (cause) {
    if (cause instanceof TypeError) {
      throw new Error(
        `${fallbackMessage} Check that the service is running and reachable.`,
        { cause },
      );
    }
    throw cause;
  }

  return readJsonResponse(response, fallbackMessage);
}
