// The JSON API (api-contract): session info, folder listing and reading .ttl files. The server
// never parses Turtle.
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { FileResponse, ListEntry, ListResponse, SessionInfo } from "../api/index.ts";
import type { DesignGuide } from "../guide/index.ts";
import { HttpError, type Sandbox } from "./sandbox.ts";

export interface Context {
  sandbox: Sandbox;
  initialFile: string | undefined;
  /** The checked design guide (spec 0007 FR-1). */
  guide: DesignGuide;
}

export interface RouteRequest {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  ctx: Context;
}

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(body));
}

export function ttlParam(url: URL, name = "path"): string {
  const value = url.searchParams.get(name);
  if (!value) throw new HttpError(400, `Missing ${name}`);
  if (!/\.ttl$/i.test(value)) throw new HttpError(400, "Only .ttl files can be opened");
  return value;
}

export function relativeTo(ctx: Context, absolute: string): string {
  return path.relative(ctx.sandbox.root, absolute).split(path.sep).join("/");
}

async function session({ res, ctx }: RouteRequest): Promise<void> {
  const info: SessionInfo = { root: path.basename(ctx.sandbox.root), guide: ctx.guide };
  if (ctx.initialFile) info.initialFile = ctx.initialFile;
  sendJson(res, 200, info);
}

async function list({ res, url, ctx }: RouteRequest): Promise<void> {
  const dirParam = url.searchParams.get("dir") ?? "";
  const dir = await ctx.sandbox.existing(dirParam || ".");
  if (!(await stat(dir)).isDirectory()) throw new HttpError(400, "Not a folder");
  const entries: ListEntry[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const kind = await entryKind(ctx, path.join(dir, entry.name));
    if (kind && (kind === "dir" || /\.ttl$/i.test(entry.name))) entries.push({ name: entry.name, kind });
  }
  entries.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "dir" ? -1 : 1));
  const body: ListResponse = { dir: relativeTo(ctx, dir), entries };
  sendJson(res, 200, body);
}

/** "dir", "ttl" (any file) or undefined for entries that leave the root through a symlink. */
async function entryKind(ctx: Context, absolute: string): Promise<"dir" | "ttl" | undefined> {
  try {
    const real = await ctx.sandbox.existing(relativeTo(ctx, absolute));
    return (await stat(real)).isDirectory() ? "dir" : "ttl";
  } catch {
    return undefined;
  }
}

async function file({ res, url, ctx }: RouteRequest): Promise<void> {
  const rel = ttlParam(url);
  const absolute = await ctx.sandbox.existing(rel);
  const info = await stat(absolute);
  if (!info.isFile()) throw new HttpError(400, "Not a file");
  const body: FileResponse = { path: relativeTo(ctx, ctx.sandbox.join(rel)), text: await readFile(absolute, "utf8"), mtimeMs: info.mtimeMs };
  sendJson(res, 200, body);
}

export type Route = (request: RouteRequest) => Promise<void>;

export const READ_ROUTES: Record<string, Route> = {
  "GET /api/session": session,
  "GET /api/list": list,
  "GET /api/file": file,
};
