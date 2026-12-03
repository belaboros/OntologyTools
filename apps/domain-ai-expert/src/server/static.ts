// Serves the built UI (dist/ui), sandboxed to its folder.
import { readFile, stat } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import path from "node:path";
import { HttpError, type Sandbox } from "./sandbox.ts";

const TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

export async function serveStatic(ui: Sandbox | undefined, pathname: string, res: ServerResponse): Promise<void> {
  if (!ui) throw new HttpError(404, "The UI is not built; run npm run build -w apps/domain-ai-expert");
  let relative: string;
  try {
    relative = decodeURIComponent(pathname).replace(/^\/+/, "");
  } catch {
    throw new HttpError(400, "Invalid path");
  }
  let file = await ui.existing(relative || "index.html");
  if ((await stat(file)).isDirectory()) file = await ui.existing(path.join(relative, "index.html"));
  const body = await readFile(file);
  res.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream", "cache-control": "no-cache", "x-content-type-options": "nosniff" });
  res.end(body);
}
