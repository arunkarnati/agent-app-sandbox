export interface ConfigurationSetting {
  key: string;
  value: string;
}

export interface SecretConfigurationStatus {
  key: string;
  configured: boolean;
}

export interface ServiceConfigurationSnapshot {
  service: string;
  settings: ConfigurationSetting[];
  secrets: SecretConfigurationStatus[];
}

const URL_SETTING_KEYS = new Set([
  "AGENT_URL",
  "AGENT_API_URL",
  "AG_UI_BACKEND_URL",
  "LANGSMITH_OTEL_TRACES_ENDPOINT",
  "OTEL_EXPORTER_OTLP_ENDPOINT",
]);
const CREDENTIAL_QUERY_PARAMETER_SEGMENTS = new Set([
  "auth",
  "authorization",
  "credential",
  "key",
  "password",
  "secret",
  "sig",
  "signature",
  "token",
  "jwt",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getRequiredEntry(
  entries: unknown[],
  group: string,
  key: string,
): Record<string, unknown> {
  const matches = entries.filter(
    (entry): entry is Record<string, unknown> => isRecord(entry) && entry.key === key,
  );
  if (matches.length !== 1) {
    throw new Error(
      `Configuration response must contain one ${group} entry for ${key}.`,
    );
  }

  return matches[0];
}

export function sanitizeConfigurationValue(key: string, value: string): string {
  if (!URL_SETTING_KEYS.has(key) || value === "Not set") {
    return value;
  }

  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    url.hash = "";
    for (const parameter of [...url.searchParams.keys()]) {
      const normalizedParameter = parameter
        .replace(/([a-z\d])([A-Z])/g, "$1_$2")
        .toLowerCase();
      const parameterSegments = normalizedParameter.split(/[^a-z\d]+/);
      if (
        parameterSegments.some((segment) =>
          CREDENTIAL_QUERY_PARAMETER_SEGMENTS.has(segment),
        ) ||
        normalizedParameter === "apikey"
      ) {
        url.searchParams.set(parameter, "[REDACTED]");
      }
    }

    return url.toString();
  } catch {
    return "Set (invalid URL; value hidden)";
  }
}

export function sanitizeRemoteSnapshot(
  service: string,
  settingKeys: readonly string[],
  secretKeys: readonly string[],
  payload: unknown,
): ServiceConfigurationSnapshot {
  if (!isRecord(payload)) {
    throw new Error("Configuration endpoint returned an invalid payload.");
  }

  const settings = payload.settings;
  const secrets = payload.secrets;
  if (!Array.isArray(settings) || !Array.isArray(secrets)) {
    throw new Error("Configuration endpoint returned an invalid payload.");
  }

  return {
    service,
    settings: settingKeys.map((key) => {
      const setting = getRequiredEntry(settings, "setting", key);
      if (typeof setting.value !== "string" || setting.value.trim() === "") {
        throw new Error(
          `Configuration response has an invalid setting value for ${key}.`,
        );
      }

      return { key, value: sanitizeConfigurationValue(key, setting.value) };
    }),
    secrets: secretKeys.map((key) => {
      const secret = getRequiredEntry(secrets, "secret", key);
      if (typeof secret.configured !== "boolean") {
        throw new Error(
          `Configuration response has an invalid secret status for ${key}.`,
        );
      }

      return { key, configured: secret.configured };
    }),
  };
}

export function readConfigurationSnapshot(
  service: string,
  settingKeys: readonly string[],
  secretKeys: readonly string[],
): ServiceConfigurationSnapshot {
  return {
    service,
    settings: settingKeys.map((key) => ({
      key,
      value: sanitizeConfigurationValue(key, process.env[key]?.trim() || "Not set"),
    })),
    secrets: secretKeys.map((key) => ({
      key,
      configured: Boolean(process.env[key]?.trim()),
    })),
  };
}
