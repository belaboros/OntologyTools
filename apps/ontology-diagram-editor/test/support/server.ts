// Helpers for server tests: a temporary start folder and a running server on a free port.
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { request, type ClientRequest } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { DesignGuide } from "../../src/guide/index.ts";
import { startServer, type RunningServer } from "../../src/server/index.ts";
import { VARIANT_B } from "./guide.ts";

export function tempRoot(files: Record<string, string> = {}): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "ode-test-")));
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  return root;
}

export function removeRoot(root: string): void {
  rmSync(root, { recursive: true, force: true });
}

export async function serve(root: string, options: { initialFile?: string; uiDir?: string; guide?: DesignGuide } = {}): Promise<RunningServer> {
  const guide = options.guide ?? VARIANT_B;
  return startServer({ root, port: 0, uiDir: options.uiDir ?? join(root, ".no-ui"), guide, ...(options.initialFile ? { initialFile: options.initialFile } : {}) });
}

export interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

export function http(port: number, path: string, init: { method?: string; host?: string; body?: string; address?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: init.address ?? "127.0.0.1", port, path, method: init.method ?? "GET", headers: { host: init.host ?? `127.0.0.1:${port}` } },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => (body += chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
      },
    );
    req.on("error", reject);
    if (init.body !== undefined) req.write(init.body);
    req.end();
  });
}

export const q = (value: string) => encodeURIComponent(value);

/** A server-sent event stream: `next()` resolves with the next event's name. */
export interface EventStream {
  next(): Promise<string>;
  close(): void;
}

export function subscribe(port: number, path: string): Promise<EventStream> {
  return new Promise((resolve, reject) => {
    const queue: string[] = [];
    const waiting: ((event: string) => void)[] = [];
    let buffer = "";
    const req: ClientRequest = request({ host: "127.0.0.1", port, path, headers: { host: `127.0.0.1:${port}` } }, (res) => {
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const event = /^event: (.+)$/m.exec(block)?.[1];
          if (!event) continue;
          const resolveNext = waiting.shift();
          if (resolveNext) resolveNext(event);
          else queue.push(event);
        }
      });
      resolve({
        next: () => {
          const ready = queue.shift();
          return ready ? Promise.resolve(ready) : new Promise((done) => waiting.push(done));
        },
        close: () => req.destroy(),
      });
    });
    req.on("error", reject);
    req.end();
  });
}
