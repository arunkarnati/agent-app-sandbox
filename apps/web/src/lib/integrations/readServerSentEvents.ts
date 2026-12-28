import { createServerSentEventParser } from "@/lib/integrations/serverSentEventParser";

export async function readServerSentEvents(
  stream: ReadableStream<Uint8Array>,
  onData: (data: string) => boolean | void,
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const parser = createServerSentEventParser();

  try {
    while (true) {
      const { done, value } = await reader.read();
      const chunk = decoder.decode(value, { stream: !done });
      const frames = [...parser.push(chunk), ...(done ? parser.flush() : [])];

      for (const frame of frames) {
        if (frame.data !== undefined && onData(frame.data) === false) {
          await reader.cancel();
          return;
        }
      }

      if (done) {
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
