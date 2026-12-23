// The local HTTP server (FR-1): bound to 127.0.0.1 only, Host header checked against DNS
// rebinding, no CORS headers. Routes come from routes.ts (read) and the layout and watch modules.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { HttpError, Sandbox } from "./sandbox.ts";
import { serveStatic } from "./static.ts";
import { READ_ROUTES, sendJson, type Context, type Route } from "./routes.ts";
import { LAYOUT_ROUTES } from "./layout-routes.ts";
import { WATCH_ROUTES } from "./watch.ts";
import type { DesignGuide } from "../guide/index.ts";

export const HOST = "127.0.0.1";

export interface ServerOptions {
  /** The start folder: the sandbox for every request. */
  root: string;
  /** Folder of the built UI. */
  uiDir: string;
  /** Relative path of the file given on the command line. */
  initialFile?: string;
  /** 0 = any free port. */
  port: number;
  /** The checked design guide, served with the session (spec 0007 FR-1). */
  guide: DesignGuide;
  /** Extra routes, keyed "METHOD /path". */
  routes?: Record<string, Route>;
}

export interface RunningServer {
  address: string;
  port: number;
  url: string;
  close(): Promise<void>;
}

function hostAllowed(req: IncomingMessage, port: number): boolean {
  const host = req.headers.host;
  return host === `${HOST}:${port}` || host === `localhost:${port}`;
}

function sendError(res: ServerResponse, error: unknown): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  const status = error instanceof HttpError ? error.status : 500;
  const message = error instanceof HttpError ? error.message : "Internal error";
  sendJson(res, status, { error: message });
}

export function startServer(options: ServerOptions): Promise<RunningServer> {
  const ctx: Context = { sandbox: new Sandbox(options.root), initialFile: options.initialFile, guide: options.guide };
  const ui = existsSync(options.uiDir) ? new Sandbox(options.uiDir) : undefined;
  const routes: Record<string, Route> = { ...READ_ROUTES, ...LAYOUT_ROUTES, ...WATCH_ROUTES, ...options.routes };
  let port = options.port;
  const server = createServer((req, res) => {
    if (!hostAllowed(req, port)) {
      sendJson(res, 421, { error: "Misdirected request" });
      return;
    }
    const url = new URL(req.url ?? "/", `http://${HOST}:${port}`);
    const route = routes[`${req.method} ${url.pathname}`];
    let work: Promise<void>;
    if (route) work = route({ req, res, url, ctx });
    else if (url.pathname.startsWith("/api/")) work = Promise.reject(new HttpError(404, "Unknown route"));
    else if (req.method === "GET" || req.method === "HEAD") work = serveStatic(ui, (req.url ?? "/").split("?")[0]!, res);
    else work = Promise.reject(new HttpError(405, "Method not allowed"));
    work.catch((error: unknown) => sendError(res, error));
  });
  const sockets = new Set<import("node:net").Socket>();
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port, HOST, () => {
      port = (server.address() as AddressInfo).port;
      resolve({
        address: (server.address() as AddressInfo).address,
        port,
        url: `http://${HOST}:${port}/`,
        close: () =>
          new Promise<void>((done) => {
            for (const socket of sockets) socket.destroy();
            server.close(() => done());
          }),
      });
    });
  });
}
