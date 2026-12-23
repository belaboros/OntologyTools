// GET /api/watch (FR-19): server-sent `changed` / `deleted` events for one .ttl. The folder is
// watched, not the file, so editors that save by writing a temp file and renaming it are seen too.
import { watch, type FSWatcher } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import type { WatchEvent } from "../api/index.ts";
import { ttlParam, type Route } from "./routes.ts";

export const DEBOUNCE_MS = 150;
/**
 * A file-system event can be lost right after a watcher starts (seen with FSEvents on macOS), so the
 * file is checked once more after this delay; a change made meanwhile is still reported (review T27).
 */
export const STARTUP_RECHECK_MS = 500;

/** "mtime:size" of the file, or "" when it does not exist. */
async function fingerprint(file: string): Promise<string> {
  try {
    const info = await stat(file);
    return info.isFile() ? `${info.mtimeMs}:${info.size}` : "";
  } catch {
    return "";
  }
}

const watchFile: Route = async ({ req, res, url, ctx }) => {
  const file = await ctx.sandbox.existing(ttlParam(url));
  const name = path.basename(file);
  let last = await fingerprint(file);
  res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", connection: "keep-alive" });
  res.write("retry: 2000\n: watching\n\n");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const send = (event: WatchEvent) => res.write(`event: ${event}\ndata: ${JSON.stringify({ path: url.searchParams.get("path") })}\n\n`);
  // File-system events can be late, duplicated or coalesced: only a real change is reported.
  const fire = async () => {
    const now = await fingerprint(file);
    if (now === last) return;
    last = now;
    send(now ? "changed" : "deleted");
  };
  const watcher: FSWatcher = watch(path.dirname(file), (_kind, changed) => {
    if (changed && changed.toString() !== name) return;
    clearTimeout(timer);
    timer = setTimeout(() => void fire(), DEBOUNCE_MS);
  });
  watcher.on("error", () => res.end());
  const recheck = setTimeout(() => void fire(), STARTUP_RECHECK_MS);
  req.on("close", () => {
    clearTimeout(timer);
    clearTimeout(recheck);
    watcher.close();
  });
};

export const WATCH_ROUTES: Record<string, Route> = { "GET /api/watch": watchFile };
