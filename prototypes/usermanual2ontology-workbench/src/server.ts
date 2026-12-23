// The local server of the prototype. It listens on this computer only.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, watch, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { stripTypeScriptTypes, createRequire } from "node:module";
import path from "node:path";
import { needsRestart } from "./restart.ts";
import { Parser } from "n3";
import { check } from "./check.ts";
import { extract } from "./extract.ts";
import { parseManual, within } from "./manual.ts";
import { build, toTurtle } from "./turtle.ts";
import type { Decisions, Items, Manual, Proposal, Run } from "./types.ts";

const here = path.join(import.meta.dirname, "..");
const folder = path.resolve(process.argv[2] ?? path.join(here, "../../data/user-manuals-maple-court/manuals"));
// The ontology and the decisions belong to the manuals: they are kept beside the "manuals" folder.
const work = path.resolve(process.env.WORK_DIR ?? (path.basename(folder) === "manuals" ? path.dirname(folder) : folder));
const port = Number(process.env.PORT ?? 5190);
mkdirSync(work, { recursive: true });

const file = (name: string): string => path.join(work, name);
const readJson = <T>(name: string): T | undefined => (existsSync(file(name)) ? (JSON.parse(readFileSync(file(name), "utf8")) as T) : undefined);
function write(name: string, text: string): void { writeFileSync(`${file(name)}.tmp`, text); renameSync(`${file(name)}.tmp`, file(name)); }

const manuals: Manual[] = readdirSync(folder).filter((f) => f.endsWith(".md")).sort().map((f, i) => parseManual(f.slice(0, -3), i + 1, readFileSync(path.join(folder, f), "utf8")));
const progress = { running: false, chars: 0, started: 0, error: "" };

const emptyItems = (proposals: Proposal[]): Items => Object.fromEntries(proposals.map((p) => [p.key, { st: "EXTRACTED" as const, level: p.level, option: p.kind === "contradiction" ? -1 : 0 }]));

async function readManuals(part?: string): Promise<void> {
  const before = readJson<Run>("extraction.json");
  const decisions = readJson<Decisions>("decisions.json");
  const kept = part ? before?.excludable.find((e) => e.from === part) : undefined;
  const onlyBlocks = kept && new Set(manuals.flatMap((m) => m.blocks).filter((b) => within(b.id, kept)).map((b) => b.id));
  const known = kept && before && decisions ? [...build([...before.proposals, ...decisions.added], decisions.items).owner.values()].map(({ term }) => ({ id: term.id, label: term.label })) : undefined;
  const { raw, usage } = await extract({ manuals, onlyBlocks, known }, (chars) => { progress.chars = chars; });
  write(kept ? "claude-answer-part.json" : "claude-answer.json", JSON.stringify(raw, null, 2));
  if (!kept || !before || !decisions) {
    const run: Run = { ...check(raw, manuals), usage: [usage] };
    write("extraction.json", JSON.stringify(run, null, 2));
    saveDecisions({ version: 1, way: "workbench", items: emptyItems(run.proposals), added: [], excluded: {} });
    return;
  }
  const more = check({ ...raw, excludable: [] }, manuals, new Set([...before.proposals, ...decisions.added].map((p) => p.key)));
  write("extraction.json", JSON.stringify({ ...before, excludable: before.excludable.filter((e) => e !== kept), proposals: [...before.proposals, ...more.proposals], dropped: [...before.dropped, ...more.dropped], usage: [...before.usage, usage] }, null, 2));
  saveDecisions({ ...decisions, items: { ...decisions.items, ...emptyItems(more.proposals) } });
}

function saveDecisions(decisions: Decisions): { valid: boolean; error?: string } {
  const run = readJson<Run>("extraction.json");
  write("decisions.json", JSON.stringify(decisions, null, 2));
  const turtle = toTurtle([...(run?.proposals ?? []), ...decisions.added], decisions.items);
  try { new Parser().parse(turtle); } catch (error) { return { valid: false, error: (error as Error).message }; }
  write("ontology.owl.ttl", turtle);
  return { valid: true };
}

function startReading(part?: string): void {
  Object.assign(progress, { running: true, chars: 0, started: Date.now(), error: "" });
  readManuals(part).catch((error: Error) => { progress.error = error.message; console.error(error); }).finally(() => { progress.running = false; });
}

async function body(req: IncomingMessage): Promise<unknown> {
  let text = "";
  for await (const chunk of req) { text += String(chunk); if (text.length > 5e6) throw new Error("Request too large"); }
  return JSON.parse(text || "{}");
}
const json = (res: ServerResponse, value: unknown, code = 200): void => { res.writeHead(code, { "content-type": "application/json" }).end(JSON.stringify(value)); };

const STATIC: Record<string, [string, string]> = {
  "/": [path.join(here, "public/index.html"), "text/html; charset=utf-8"],
  "/style.css": [path.join(here, "public/style.css"), "text/css; charset=utf-8"],
  "/panes.css": [path.join(here, "public/panes.css"), "text/css; charset=utf-8"],
  "/elk.js": [createRequire(import.meta.url).resolve("elkjs/lib/elk.bundled.js"), "text/javascript; charset=utf-8"],
};
function serveFile(url: string, res: ServerResponse): boolean {
  const script = /^\/src\/(add|app|changes|edit|forms|graph|live|manual|merge|move|panes|select|shapes|store|turtle|types|view)\.ts$/.exec(url);
  if (script) { res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" }).end(stripTypeScriptTypes(readFileSync(path.join(here, "src", `${script[1]}.ts`), "utf8"))); return true; }
  const found = Object.hasOwn(STATIC, url) ? STATIC[url] : undefined;
  if (found) res.writeHead(200, { "content-type": found[1], "cache-control": "no-store" }).end(readFileSync(found[0]));
  return !!found;
}

async function post(url: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  // Only this page may write or start a request that costs money.
  if (req.headers.origin !== `http://${req.headers.host}`) return json(res, { error: "Wrong origin" }, 403);
  const data = await body(req);
  if (url === "/api/read") {
    if (progress.running) return json(res, { error: "Claude is already reading." }, 409);
    startReading((data as { part?: string }).part);
    return json(res, { started: true });
  }
  if (url === "/api/decisions") return progress.running ? json(res, { error: "Claude is reading. Please wait." }, 409) : json(res, saveDecisions(data as Decisions));
  return json(res, { error: "Not found" }, 404);
}

// Live reload (dev.ts sets LIVE): the open pages reload after a saved change. A change of the server's own code restarts
// the server instead, and the pages reload when it is back.
const live = process.env.LIVE === "1";
const pages = new Set<ServerResponse>();
let reloadTimer: NodeJS.Timeout | undefined;
function reloadPages(_event: string, name: string | null): void {
  if (!name || needsRestart(name)) return;
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => pages.forEach((page) => page.write("data: reload\n\n")), 100);
}
if (live) for (const dir of ["src", "public"]) watch(path.join(here, dir), reloadPages);

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = (req.url ?? "/").split("?")[0];
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host ?? "")) return json(res, { error: "Wrong host" }, 403);
  if (req.method === "POST") return post(url, req, res);
  if (url === "/api/progress") return json(res, { ...progress, seconds: progress.started ? Math.round((Date.now() - progress.started) / 1000) : 0 });
  if (live && url === "/api/live") { res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" }).write("retry: 300\n\n"); pages.add(res); res.on("close", () => pages.delete(res)); return; }
  if (url === "/api/all") return json(res, { live, manuals, run: readJson<Run>("extraction.json") ?? null, decisions: readJson<Decisions>("decisions.json") ?? null });
  if (!serveFile(url, res)) json(res, { error: "Not found" }, 404);
}

createServer((req, res) => { handle(req, res).catch((error: Error) => json(res, { error: error.message }, 500)); })
  .on("error", (error: NodeJS.ErrnoException) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. The prototype is probably running already: open http://127.0.0.1:${port}` : error.message);
    process.exit(1);
  })
  .listen(port, "127.0.0.1", () => console.log(`UserManual2Ontology prototype: http://127.0.0.1:${port}\nManuals: ${folder}\nResults: ${work}`));
