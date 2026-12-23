// Serves the built UI (dist/ui), sandboxed to its folder.
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { ServerResponse } from "node:http";
import { HttpError, Sandbox } from "./sandbox.ts";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

export async function serveStatic(uiSandbox: Sandbox | undefined, pathname: string, res: ServerResponse): Promise<void> {
  if (!uiSandbox) throw new HttpError(404, "The UI is not built; run npm run build");
  let relative: string;
  try {
    relative = decodeURIComponent(pathname).replace(/^\/+/, "");
  } catch {
    throw new HttpError(400, "Invalid path");
  }
  let file = await uiSandbox.existing(relative || "index.html");
  if ((await stat(file)).isDirectory()) file = await uiSandbox.existing(path.join(relative, "index.html"));
  const body = await readFile(file);
  res.writeHead(200, {
    "content-type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "cache-control": "no-cache",
    "x-content-type-options": "nosniff",
  });
  res.end(body);
}
