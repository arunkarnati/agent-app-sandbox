const ALLOWED_DASHBOARD_HOSTS = new Set([
  "localhost:3000",
  "127.0.0.1:3000",
  "[::1]:3000",
]);

export function isLocalDashboardRequest(request: Request): boolean {
  if (process.env.NODE_ENV !== "development") {
    return false;
  }

  const requestUrl = new URL(request.url);
  const requestHost = (request.headers.get("host") ?? requestUrl.host).toLowerCase();
  if (!ALLOWED_DASHBOARD_HOSTS.has(requestHost)) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin === null) {
    return true;
  }

  try {
    const originUrl = new URL(origin);
    return (
      originUrl.host.toLowerCase() === requestHost &&
      originUrl.protocol === requestUrl.protocol
    );
  } catch {
    return false;
  }
}
