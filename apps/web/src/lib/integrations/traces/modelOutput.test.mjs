import assert from "node:assert/strict";
import test from "node:test";
import { getModelOutput } from "./modelOutput.ts";

const attribute = (key, value) => ({ key, value: { stringValue: value } });
const outputAttributes = (parts) => [
  attribute("gen_ai.request.model", "synthetic-model"),
  attribute("gen_ai.output.messages", JSON.stringify([{ role: "assistant", parts }])),
];

test("projects only generated text and tool calls, preserving their order", () => {
  const attributes = outputAttributes([
    { type: "text", content: "Synthetic generated text" },
    { type: "thinking", content: "excluded-reasoning-sentinel" },
    { type: "blob", content: "excluded-binary-sentinel" },
    {
      type: "tool_call",
      name: "synthetic_tool",
      id: "call-1",
      arguments: { status: "Ready" },
    },
    { type: "tool_call_response", result: "excluded-tool-result-sentinel" },
  ]);
  attributes.push(attribute("gen_ai.input.messages", "excluded-input-sentinel"));
  attributes.push(attribute("http.authorization", "excluded-attribute-sentinel"));
  const output = getModelOutput(attributes);
  assert.equal(output.status, "captured");
  assert.deepEqual(
    output.parts.map((part) => part.type),
    ["text", "tool-call"],
  );
  assert.equal(output.parts[0].text, "Synthetic generated text");
  assert.deepEqual(JSON.parse(output.parts[1].arguments), { status: "Ready" });
  assert.ok(!JSON.stringify(output).includes("excluded-"));
});

test("metadata-only and absent output are distinct from unreadable output", () => {
  const metadata = getModelOutput(
    outputAttributes([
      { type: "text" },
      { type: "tool_call", name: "synthetic_tool", id: "call-1" },
    ]),
  );
  assert.equal(metadata.status, "not-recorded");
  assert.equal(metadata.parts[0].arguments, null);
  assert.equal(
    getModelOutput([attribute("gen_ai.request.model", "synthetic-model")]).status,
    "not-recorded",
  );
  for (const invalid of [
    "{incomplete",
    "null",
    "{}",
    '[{"role":"assistant","parts":null}]',
  ])
    assert.equal(
      getModelOutput([attribute("gen_ai.output.messages", invalid)]).status,
      "unreadable",
    );
  assert.equal(getModelOutput([]), null);
});

test("preserves incomplete tool-call argument strings for inspection", () => {
  const output = getModelOutput(
    outputAttributes([{ type: "tool_call", name: "first", arguments: "{incomplete" }]),
  );
  assert.equal(output.parts[0].arguments, "{incomplete");
});
