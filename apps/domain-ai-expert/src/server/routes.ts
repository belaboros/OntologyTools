// The session's HTTP API (plan 0008, HTTP API). Chat replies stream as Server-Sent Events.
import { readFile, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { z } from "zod";
import { ROUTES, type FilesResponse, type SessionResponse, type StreamEvent } from "../api/index.ts";
import { loadSession, type Session, type SessionConfig } from "../session/index.ts";
import { listTurtleFiles } from "./files.ts";
import type { Logger } from "./logger.ts";
import { HttpError, type Sandbox } from "./sandbox.ts";

export interface Context {
  sandbox: Sandbox;
  initialFile?: string;
  sessionConfig: SessionConfig;
  logger: Logger;
  session?: Session;
  busy: boolean;
}

export interface RouteArgs {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  ctx: Context;
}

export type Route = (args: RouteArgs) => Promise<void>;

const MAX_BODY = 64 * 1024;
const SessionBody = z.strictObject({ path: z.string().min(1) });
const ChatBody = z.strictObject({ message: z.string().min(1).max(20_000), level: z.number().int().min(1).max(3), showTechnical: z.boolean() });

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody<T>(req: IncomingMessage, schema: z.ZodType<T>): Promise<T> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new HttpError(413, "Request body too large");
    chunks.push(chunk as Buffer);
  }
  let json: unknown;
  try {
    json = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new HttpError(400, "Invalid request body");
  return parsed.data;
}

function requireSession(ctx: Context): Session {
  if (!ctx.session) throw new HttpError(409, "No ontology is loaded; choose a file first");
  return ctx.session;
}

async function openSession({ req, res, ctx }: RouteArgs): Promise<void> {
  const body = await readBody(req, SessionBody);
  const file = await ctx.sandbox.existing(body.path);
  if (!body.path.endsWith(".ttl")) throw new HttpError(400, "Choose a .ttl file");
  const { size } = await stat(file);
  const limit = ctx.sessionConfig.maxFileBytes;
  if (size > limit) {
    sendJson(res, 200, { ok: false, error: `${body.path} is larger than ${limit} bytes (${size}); raise DOMAIN_EXPERT_MAX_FILE_BYTES to load it.` } satisfies SessionResponse);
    return;
  }
  const result = loadSession(body.path, await readFile(file, "utf8"), ctx.sessionConfig);
  if (!result.ok) {
    sendJson(res, 200, (result.line === undefined ? { ok: false, error: result.error } : { ok: false, error: result.error, line: result.line }) satisfies SessionResponse);
    return;
  }
  ctx.session = result.session;
  ctx.logger.info(`loaded ${body.path}: ${result.session.summary.statedTriples} stated, ${result.session.summary.inferredTriples} inferred triples`);
  sendJson(res, 200, { ok: true, summary: result.session.summary } satisfies SessionResponse);
}

async function chat({ req, res, ctx }: RouteArgs): Promise<void> {
  const session = requireSession(ctx);
  const body = await readBody(req, ChatBody);
  if (ctx.busy) throw new HttpError(409, "An answer is still being written");
  ctx.busy = true;
  res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache", connection: "keep-alive" });
  const send = (e: StreamEvent) => {
    if (e.type === "error") ctx.logger.warn(`chat turn failed: ${e.kind}: ${e.message}`);
    res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
  };
  try {
    await session.chat(body, send);
  } finally {
    ctx.busy = false;
    res.end();
  }
}

export const API_ROUTES: Readonly<Record<string, Route>> = {
  [`GET ${ROUTES.files}`]: async ({ res, ctx }) => {
    const body: FilesResponse = { root: path.basename(ctx.sandbox.root), files: await listTurtleFiles(ctx.sandbox.root) };
    if (ctx.initialFile) body.initial = ctx.initialFile;
    sendJson(res, 200, body);
  },
  [`POST ${ROUTES.session}`]: openSession,
  [`POST ${ROUTES.chat}`]: chat,
  [`POST ${ROUTES.newConversation}`]: async ({ req, res, ctx }) => {
    req.resume();
    requireSession(ctx).newConversation();
    sendJson(res, 200, { ok: true });
  },
  [`GET ${ROUTES.element}`]: async ({ res, url, ctx }) => {
    const view = requireSession(ctx).element(url.searchParams.get("iri") ?? "");
    if (!view) throw new HttpError(404, "No such element");
    sendJson(res, 200, view);
  },
  [`GET ${ROUTES.export}`]: async ({ res, ctx }) => {
    const session = requireSession(ctx);
    const name = `${path.basename(session.summary.file, ".ttl")}-conversation.md`.replace(/[^\w.-]/g, "_");
    res.writeHead(200, { "content-type": "text/markdown; charset=utf-8", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" });
    res.end(session.exportMarkdown());
  },
};
