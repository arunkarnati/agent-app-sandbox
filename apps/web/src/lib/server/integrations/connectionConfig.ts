import "server-only";

export class IntegrationAdapterError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
  }
}

export interface ServiceOriginConfig {
  serviceName: string;
  baseUrlValue: string | undefined;
}

/** Validate a configured service origin before connecting. */
export function requireConfiguredServiceOrigin({
  serviceName,
  baseUrlValue,
}: ServiceOriginConfig): URL {
  if (!baseUrlValue) {
    throw new IntegrationAdapterError(
      `Configure the ${serviceName} base URL in apps/web/.env.local.`,
      503,
    );
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(baseUrlValue);
  } catch {
    throw new IntegrationAdapterError(
      `The configured ${serviceName} base URL must be a valid URL.`,
      503,
    );
  }

  if (
    baseUrl.pathname !== "/" ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.search ||
    baseUrl.hash
  ) {
    throw new IntegrationAdapterError(
      `The configured ${serviceName} base URL must contain only the service origin.`,
      503,
    );
  }

  const isLocalHost =
    baseUrl.hostname === "localhost" || baseUrl.hostname === "127.0.0.1";
  const usesAllowedProtocol =
    baseUrl.protocol === "https:" || (isLocalHost && baseUrl.protocol === "http:");
  if (!usesAllowedProtocol) {
    throw new IntegrationAdapterError(
      `The configured ${serviceName} base URL must use HTTPS unless it is a loopback development host.`,
      503,
    );
  }

  return baseUrl;
}
