// The local HTTP server (FR-1, NFR privacy): bound to 127.0.0.1 only, Host header checked against DNS
// rebinding (403), no CORS headers.
import { existsSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import type { ModelClient } from "../model/index.ts";
import type { ServerConfig } from "./config.ts";
import type { Logger } from "./logger.ts";
import { API_ROUTES, sendJson, type Context } from "./routes.ts";
import { HttpError, Sandbox } from "./sandbox.ts";
import { serveStatic } from "./static.ts";

export const HOST = "127.0.0.1";

export interface ServerOptions {
  config: ServerConfig;
  uiDir: string;
  model: ModelClient;
  logger: Logger;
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

function sendError(res: ServerResponse, error: unknown, logger: Logger): void {
  if (!(error instanceof HttpError)) logger.error(`request failed: ${error instanceof Error ? error.message : String(error)}`);
  if (res.headersSent) {
    res.end();
    return;
  }
  sendJson(res, error instanceof HttpError ? error.status : 500, { error: error instanceof HttpError ? error.message : "Internal error" });
}

function contextOf(options: ServerOptions): Context {
  const { config, model, logger } = options;
  const ctx: Context = {
    sandbox: new Sandbox(config.root),
    sessionConfig: { model, modelId: config.modelId, maxToolCalls: config.maxToolCalls, maxFileBytes: config.maxFileBytes, env: config.priceEnv },
    logger,
    busy: false,
  };
  if (config.file) ctx.initialFile = config.file;
  return ctx;
}

export function startServer(options: ServerOptions): Promise<RunningServer> {
  const ctx = contextOf(options);
  const ui = existsSync(options.uiDir) ? new Sandbox(options.uiDir) : undefined;
  let port = options.config.port;
  const server = createServer((req, res) => {
    if (!hostAllowed(req, port)) {
      sendJson(res, 403, { error: "Forbidden host" });
      return;
    }
    const url = new URL(req.url ?? "/", `http://${HOST}:${port}`);
    const route = API_ROUTES[`${req.method} ${url.pathname}`];
    let work: Promise<void>;
    if (route) work = route({ req, res, url, ctx });
    else if (url.pathname.startsWith("/api/")) work = Promise.reject(new HttpError(404, "Unknown route"));
    else if (req.method === "GET") work = serveStatic(ui, url.pathname, res);
    else work = Promise.reject(new HttpError(405, "Method not allowed"));
    work.catch((error: unknown) => sendError(res, error, options.logger)).finally(() => options.logger.info(`${req.method} ${url.pathname} ${res.statusCode}`));
  });
  const sockets = new Set<Socket>();
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.config.port, HOST, () => {
      const address = server.address() as AddressInfo;
      port = address.port;
      resolve({
        address: address.address,
        port,
        url: `http://${HOST}:${port}/`,
        close: () => new Promise<void>((done) => {
          for (const socket of sockets) socket.destroy();
          server.close(() => done());
        }),
      });
    });
  });
}
