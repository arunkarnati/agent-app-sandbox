interface ServerSentEventFrame {
  raw: string;
  data?: string;
}

/** Parse SSE data fields while preserving the complete frame for size checks. */
function parseServerSentEventFrame(lines: string[]): ServerSentEventFrame {
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith(":")) {
      continue;
    }

    const separator = line.indexOf(":");
    const field = separator === -1 ? line : line.slice(0, separator);
    if (field !== "data") {
      continue;
    }

    const value = separator === -1 ? "" : line.slice(separator + 1);
    dataLines.push(value.startsWith(" ") ? value.slice(1) : value);
  }

  return {
    raw: lines.join("\n"),
    ...(dataLines.length > 0 ? { data: dataLines.join("\n") } : {}),
  };
}

/** Incrementally split SSE streams, including CR, LF, and CRLF line endings. */
export function createServerSentEventParser() {
  let line = "";
  let frameLines: string[] = [];
  let previousWasCarriageReturn = false;

  function finishLine(frames: ServerSentEventFrame[]): void {
    if (line.length === 0) {
      frames.push(parseServerSentEventFrame(frameLines));
      frameLines = [];
      return;
    }

    frameLines.push(line);
    line = "";
  }

  function push(chunk: string): ServerSentEventFrame[] {
    const frames: ServerSentEventFrame[] = [];

    for (const character of chunk) {
      if (previousWasCarriageReturn) {
        previousWasCarriageReturn = false;
        if (character === "\n") {
          continue;
        }
      }

      if (character === "\r") {
        finishLine(frames);
        previousWasCarriageReturn = true;
      } else if (character === "\n") {
        finishLine(frames);
      } else {
        line += character;
      }
    }

    return frames;
  }

  function flush(): ServerSentEventFrame[] {
    if (line.length === 0 && frameLines.length === 0) {
      return [];
    }

    if (line.length > 0) {
      frameLines.push(line);
      line = "";
    }

    const frame = parseServerSentEventFrame(frameLines);
    frameLines = [];
    previousWasCarriageReturn = false;

    return [frame];
  }

  return { push, flush };
}
