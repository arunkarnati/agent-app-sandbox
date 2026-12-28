import assert from "node:assert/strict";
import test from "node:test";
import {
  sanitizeConfigurationValue,
  sanitizeRemoteSnapshot,
} from "./configurationSnapshot.ts";

test("redacts credential components from URL-valued settings", () => {
  const rawUrl =
    "https://user:pass@traces.example/v1?region=west&api_key=key-sentinel&accessToken=token-sentinel&monkey=example#id=fragment-sentinel";
  const sanitized = sanitizeConfigurationValue(
    "LANGSMITH_OTEL_TRACES_ENDPOINT",
    rawUrl,
  );
  const url = new URL(sanitized);

  assert.equal(url.username, "");
  assert.equal(url.password, "");
  assert.equal(url.searchParams.get("api_key"), "[REDACTED]");
  assert.equal(url.searchParams.get("accessToken"), "[REDACTED]");
  assert.equal(url.searchParams.get("region"), "west");
  assert.equal(url.searchParams.get("monkey"), "example");
  assert.equal(url.hash, "");
  assert.ok(!sanitized.includes("key-sentinel"));
  assert.ok(!sanitized.includes("token-sentinel"));

  const remoteSnapshot = sanitizeRemoteSnapshot(
    "Agent API",
    ["LANGSMITH_OTEL_TRACES_ENDPOINT"],
    [],
    {
      settings: [{ key: "LANGSMITH_OTEL_TRACES_ENDPOINT", value: rawUrl }],
      secrets: [],
    },
  );
  assert.deepEqual(remoteSnapshot.settings, [
    { key: "LANGSMITH_OTEL_TRACES_ENDPOINT", value: sanitized },
  ]);
});

test("rejects incomplete remote configuration instead of fabricating missing values", () => {
  assert.throws(
    () =>
      sanitizeRemoteSnapshot(
        "Agent API",
        ["OTEL_EXPORTER_OTLP_ENDPOINT"],
        ["LANGSMITH_API_KEY"],
        {
          settings: [],
          secrets: [{ key: "LANGSMITH_API_KEY", configured: false }],
        },
      ),
    /one setting entry for OTEL_EXPORTER_OTLP_ENDPOINT/,
  );
  assert.throws(
    () =>
      sanitizeRemoteSnapshot("Agent API", ["OTEL_EXPORTER_OTLP_ENDPOINT"], [], {
        settings: [{ key: "OTEL_EXPORTER_OTLP_ENDPOINT", value: " " }],
        secrets: [],
      }),
    /invalid setting value for OTEL_EXPORTER_OTLP_ENDPOINT/,
  );
});

test("rejects remote secret status values that are not booleans", () => {
  assert.throws(
    () =>
      sanitizeRemoteSnapshot("Agent API", [], ["LANGSMITH_API_KEY"], {
        settings: [],
        secrets: [{ key: "LANGSMITH_API_KEY", configured: "false" }],
      }),
    /invalid secret status for LANGSMITH_API_KEY/,
  );
});

test("drops any credential value returned by a remote configuration service", () => {
  const snapshot = sanitizeRemoteSnapshot("Agent API", [], ["LANGSMITH_API_KEY"], {
    settings: [],
    secrets: [
      {
        key: "LANGSMITH_API_KEY",
        configured: true,
        value: "secret-sentinel",
      },
    ],
  });

  assert.deepEqual(snapshot.secrets, [{ key: "LANGSMITH_API_KEY", configured: true }]);
  assert.ok(!JSON.stringify(snapshot).includes("secret-sentinel"));
});
