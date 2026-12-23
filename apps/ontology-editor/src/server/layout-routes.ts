// GET / PUT /api/layout (FR-15, FR-16; spec 0002 FR-7): read and atomically write the layout file
// of one visibility level next to a .ttl. The server computes the layout path from the ontology
// and the level; the client never names it, so the legacy `<name>.owl.layout.json` is unreachable.
import { access, constants, readFile } from "node:fs/promises";
import path from "node:path";
import { layoutPathFor, parseLayoutLevel, type LayoutLevel, type LayoutResponse, type SaveResponse } from "../api/index.ts";
import { writeAtomic } from "./atomic.ts";
import { HttpError } from "./sandbox.ts";
import { sendJson, ttlParam, type Route } from "./routes.ts";

const MAX_LAYOUT_BYTES = 10 * 1024 * 1024;

function readBody(req: import("node:http").IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_LAYOUT_BYTES) {
        reject(new HttpError(413, "Layout too large"));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function isJsonObject(text: string): boolean {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value);
  } catch {
    return false;
  }
}

function levelParam(url: URL): LayoutLevel {
  const level = parseLayoutLevel(url.searchParams.get("level"));
  if (level === undefined) throw new HttpError(400, "Missing or invalid level (1-4)");
  return level;
}

const WRITE_DENIED = new Set(["EACCES", "EPERM", "EROFS"]);

/** An existing layout file the user made read-only is not replaced (spec 0002 AC-22). */
async function refuseReadOnly(target: string): Promise<void> {
  try {
    await access(target, constants.W_OK);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code ?? "";
    if (WRITE_DENIED.has(code)) throw new HttpError(403, `The layout file ${path.basename(target)} is read-only`);
  }
}

const getLayout: Route = async ({ res, url, ctx }) => {
  const absolute = await ctx.sandbox.existing(layoutPathFor(ttlParam(url), levelParam(url)));
  const body: LayoutResponse = { text: await readFile(absolute, "utf8") };
  sendJson(res, 200, body);
};

const putLayout: Route = async ({ req, res, url, ctx }) => {
  const rel = ttlParam(url);
  const target = await ctx.sandbox.writableSibling(rel, path.basename(layoutPathFor(rel, levelParam(url))));
  const text = await readBody(req);
  if (!isJsonObject(text)) throw new HttpError(400, "The layout must be a JSON object");
  await refuseReadOnly(target);
  try {
    await writeAtomic(target, text);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code ?? "";
    if (WRITE_DENIED.has(code)) throw new HttpError(403, `The folder is not writable (${code}: permission denied)`);
    throw new HttpError(500, `Could not write the layout file (${code || "unknown error"})`);
  }
  const body: SaveResponse = { ok: true };
  sendJson(res, 200, body);
};

export const LAYOUT_ROUTES: Record<string, Route> = {
  "GET /api/layout": getLayout,
  "PUT /api/layout": putLayout,
};
