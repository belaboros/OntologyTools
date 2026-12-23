// The browser side of the HTTP API (api-contract). An interface, so the shell can be tested with
// a fake server.
import { API, type FileResponse, type LayoutLevel, type LayoutResponse, type ListResponse, type SessionInfo, type WatchEvent } from "../../api/index.ts";

export interface ApiClient {
  session(): Promise<SessionInfo>;
  list(dir: string): Promise<ListResponse>;
  readFile(path: string): Promise<FileResponse>;
  /** The layout file text of one level, or undefined when there is none. */
  readLayout(path: string, level: LayoutLevel): Promise<string | undefined>;
  saveLayout(path: string, level: LayoutLevel, text: string): Promise<void>;
  /** Subscribes to change events of one file; returns the unsubscribe function. */
  watch(path: string, onEvent: (event: WatchEvent) => void): () => void;
}

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function json<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new ApiError(response.status, body.error ?? `HTTP ${response.status}`);
  return body;
}

const query = (route: string, name: string, value: string) => `${route}?${name}=${encodeURIComponent(value)}`;
const layoutQuery = (path: string, level: LayoutLevel) => `${query(API.layout, "path", path)}&level=${level}`;

export function httpClient(): ApiClient {
  return {
    session: async () => json<SessionInfo>(await fetch(API.session)),
    list: async (dir) => json<ListResponse>(await fetch(query(API.list, "dir", dir))),
    readFile: async (path) => json<FileResponse>(await fetch(query(API.file, "path", path))),
    readLayout: async (path, level) => {
      const response = await fetch(layoutQuery(path, level));
      if (response.status === 404) return undefined;
      return (await json<LayoutResponse>(response)).text;
    },
    saveLayout: async (path, level, text) => {
      await json(await fetch(layoutQuery(path, level), { method: "PUT", headers: { "content-type": "application/json" }, body: text }));
    },
    watch: (path, onEvent) => {
      const source = new EventSource(query(API.watch, "path", path));
      source.addEventListener("changed", () => onEvent("changed"));
      source.addEventListener("deleted", () => onEvent("deleted"));
      return () => source.close();
    },
  };
}
