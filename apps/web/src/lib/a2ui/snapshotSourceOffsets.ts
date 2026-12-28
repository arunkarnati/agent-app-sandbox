export function getJsonErrorOffset(error: unknown, source: string) {
  if (!(error instanceof Error)) return undefined;
  const position = error.message.match(/position (\d+)/i);
  if (position) return Math.min(Number(position[1]), source.length);
  if (/unexpected end|end of json input/i.test(error.message)) return source.length;
  return undefined;
}

export function getOperationOffsets(source: string) {
  const offsets: number[] = [];
  const arrayStart = source.indexOf("[");
  if (arrayStart < 0) return offsets;

  let depth = 0;
  let inString = false;
  let escaped = false;
  let operationStart = -1;

  for (let index = arrayStart + 1; index < source.length; index += 1) {
    const character = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') {
      inString = true;
      if (depth === 0 && operationStart < 0) operationStart = index;
    } else if (character === "{" || character === "[") {
      if (depth === 0 && operationStart < 0) operationStart = index;
      depth += 1;
    } else if (character === "}" || character === "]") {
      if (character === "]" && depth === 0) {
        if (operationStart >= 0) offsets.push(operationStart);
        break;
      }
      depth -= 1;
    } else if (character === "," && depth === 0) {
      if (operationStart >= 0) offsets.push(operationStart);
      operationStart = -1;
    } else if (!/\s/.test(character) && depth === 0 && operationStart < 0) {
      operationStart = index;
    }
  }

  return offsets;
}

export function getJsonStringFieldOffset(
  source: string,
  field: string,
  value: string,
  start = 0,
  end = source.length,
) {
  const encodedValue = JSON.stringify(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${field}"\\s*:\\s*(${encodedValue})`).exec(
    source.slice(start, end),
  );
  return match ? start + match.index + match[0].lastIndexOf(match[1]) : null;
}
