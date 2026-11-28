/* Server-sent events with an Authorization header. `EventSource` cannot set one,
   and a token in the URL ends up in logs and history (issue #60). Covers the
   parts of EventSource the console uses, including reconnecting. */

const RETRY_MS = 3000;

class FetchStream {
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  private readonly abort = new AbortController();
  private readonly url: string;
  private readonly headers: Record<string, string>;

  constructor(url: string, headers: Record<string, string>) {
    this.url = url;
    this.headers = headers;
    void this.run();
  }

  close() {
    this.abort.abort();
  }

  private async run() {
    const signal = this.abort.signal;
    while (!signal.aborted) {
      try {
        const r = await fetch(this.url, { headers: this.headers, signal });
        if (!r.ok || !r.body) throw new Error(String(r.status));
        this.onopen?.(new Event("open"));
        await this.consume(r.body.getReader());
      } catch {
        // Falls through to the retry.
      }
      if (signal.aborted) return;
      this.onerror?.(new Event("error"));
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }

  private async consume(reader: ReadableStreamDefaultReader<Uint8Array>) {
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done || this.abort.signal.aborted) return;
      buffer += decoder.decode(value, { stream: true }).replace(/\r/g, "");
      // A blank line ends an event; comment lines (keep-alives) carry no data.
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const event of events) {
        const data = event
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).replace(/^ /, ""))
          .join("\n");
        if (data) this.onmessage?.(new MessageEvent("message", { data }));
      }
    }
  }
}

export function openEvents(url: string, headers: Record<string, string>): EventSource {
  if (!headers.Authorization) return new EventSource(url);
  return new FetchStream(url, headers) as unknown as EventSource;
}
