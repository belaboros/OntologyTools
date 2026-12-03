// The browser's view of the server API (plan 0008, HTTP API). Chat replies arrive as Server-Sent Events
// on a POST, so they are read from the fetch body rather than through EventSource.
import { ROUTES, type ChatRequest, type ElementView, type FilesResponse, type SessionResponse, type StreamEvent } from "../api/index.ts";

export interface ApiClient {
  files(): Promise<FilesResponse>;
  open(path: string): Promise<SessionResponse>;
  chat(request: ChatRequest, onEvent: (event: StreamEvent) => void): Promise<void>;
  newConversation(): Promise<void>;
  element(iri: string): Promise<ElementView | undefined>;
  exportUrl: string;
}

/** Splits an SSE byte stream, decoded to text, into events; chunks may end anywhere. */
export class SseParser {
  private buffer = "";

  push(chunk: string): StreamEvent[] {
    this.buffer += chunk;
    const blocks = this.buffer.split("\n\n");
    this.buffer = blocks.pop() ?? "";
    return blocks.flatMap((block) => {
      const data = block
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      return data ? [JSON.parse(data) as StreamEvent] : [];
    });
  }
}

const json = { "content-type": "application/json" };

async function errorText(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error ?? `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

async function readStream(body: ReadableStream<Uint8Array>, onEvent: (event: StreamEvent) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parser = new SseParser();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true })).forEach(onEvent);
  }
}

export function httpClient(fetchFn: typeof fetch = (...args) => fetch(...args)): ApiClient {
  const post = (route: string, body: unknown) => fetchFn(route, { method: "POST", headers: json, body: JSON.stringify(body) });
  return {
    files: async () => {
      const res = await fetchFn(ROUTES.files);
      if (!res.ok) throw new Error(await errorText(res));
      return (await res.json()) as FilesResponse;
    },
    open: async (path) => {
      const res = await post(ROUTES.session, { path });
      return res.ok ? ((await res.json()) as SessionResponse) : { ok: false, error: await errorText(res) };
    },
    chat: async (request, onEvent) => {
      let res: Response;
      try {
        res = await post(ROUTES.chat, request);
      } catch {
        onEvent({ type: "error", kind: "connection", message: "The app's server could not be reached." });
        return;
      }
      if (!res.ok || !res.body) onEvent({ type: "error", kind: "http", message: await errorText(res) });
      else await readStream(res.body, onEvent);
    },
    newConversation: async () => {
      await post(ROUTES.newConversation, {});
    },
    element: async (iri) => {
      const res = await fetchFn(`${ROUTES.element}?iri=${encodeURIComponent(iri)}`);
      return res.ok ? ((await res.json()) as ElementView) : undefined;
    },
    exportUrl: ROUTES.export,
  };
}
