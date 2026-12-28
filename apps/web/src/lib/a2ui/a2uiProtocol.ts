import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { SANDBOX_A2UI_CATALOG_ID } from "@/lib/a2ui/surfaceConfig";

export const A2UI_PROTOCOLS = {
  "1.0": {
    version: "1.0",
    catalogId: SANDBOX_A2UI_CATALOG_ID,
  },
} as const;

export type A2UIProtocolVersion = keyof typeof A2UI_PROTOCOLS;
export type A2UIProtocol = (typeof A2UI_PROTOCOLS)[A2UIProtocolVersion];

export function getA2UIProtocol(value: unknown): A2UIProtocol | undefined {
  if (typeof value !== "string" || !Object.hasOwn(A2UI_PROTOCOLS, value)) {
    return undefined;
  }

  return A2UI_PROTOCOLS[value as A2UIProtocolVersion];
}

/** Return a protocol only when every operation in the batch uses that version. */
export function getA2UIProtocolForOperations(
  operations: A2UIOperation[],
): A2UIProtocol | undefined {
  let protocol: A2UIProtocol | undefined;

  for (const operation of operations) {
    const incomingProtocol = getA2UIProtocol(operation.version);
    if (!incomingProtocol) {
      return undefined;
    }

    if (protocol && protocol.version !== incomingProtocol.version) {
      return undefined;
    }

    protocol = incomingProtocol;
  }

  return protocol;
}
