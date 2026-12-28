import "server-only";

export interface ServiceFetchOptions {
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 300_000;

/** Fetch a configured service without caching and with a bounded request time. */
export async function fetchServiceRequest(
  input: RequestInfo | URL,
  init: RequestInit = {},
  { timeoutMs = DEFAULT_TIMEOUT_MS }: ServiceFetchOptions = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;

  return fetch(input, {
    ...init,
    signal,
    cache: "no-store",
    headers,
  });
}
