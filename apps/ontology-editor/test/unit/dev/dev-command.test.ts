// Development mode (spec 0027), tested as the real command in its own process: the page comes from
// the sources, the API from the normal server, and a saved design guide restarts that server.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { budget } from "../../support/perf-budget.ts";
import { removeRoot, tempRoot } from "../../support/server.ts";

const COMMAND = fileURLToPath(new URL("../../../dev/main.ts", import.meta.url));
const SHIPPED = fileURLToPath(new URL("../../../design-guides/variant-b.yaml", import.meta.url));
const wait = { timeout: budget(10_000), interval: 50 };
let root: string;
let guideFile: string;
let dev: ChildProcess;
let output: string;

beforeEach(() => {
  root = tempRoot({ "a.ttl": "" });
  guideFile = join(root, "guide.yaml");
  copyFileSync(SHIPPED, guideFile);
});
afterEach(async () => {
  if (dev.exitCode === null) {
    const exited = once(dev, "exit");
    dev.kill("SIGTERM");
    await exited;
  }
  removeRoot(root);
});

function start(...args: string[]): void {
  const env = { ...process.env, INIT_CWD: root, ONTOLOGY_EDITOR_GUIDE_FILE: guideFile, ONTOLOGY_EDITOR_OPEN_BROWSER: "false" };
  dev = spawn(process.execPath, [COMMAND, ...args], { env, stdio: ["ignore", "pipe", "pipe"] });
  output = "";
  for (const stream of [dev.stdout!, dev.stderr!]) stream.setEncoding("utf8").on("data", (text: string) => (output += text));
}

/** The process ids of the server that the dev command started. */
function serverPids(): number[] {
  const found = spawnSync("pgrep", ["-P", String(dev.pid)], { encoding: "utf8" });
  return found.stdout.split("\n").filter(Boolean).map(Number);
}

function isRunning(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

/** Saves the guide until the output shows `text`: a save right after the start can come before the watcher. */
async function saveGuideUntil(content: string, text: string): Promise<void> {
  const seen = () => {
    writeFileSync(guideFile, content);
    return vi.waitFor(() => expect(output).toContain(text), { timeout: 1000, interval: 50 });
  };
  await vi.waitFor(seen, wait);
}

async function url(): Promise<string> {
  return vi.waitFor(() => /http:\/\/127\.0\.0\.1:\d+\//.exec(output)?.[0] ?? expect.fail(`no address in: ${output}`), wait);
}

test("serves the sources with live reload and passes the API through (AC-1)", async () => {
  start("a.ttl");
  const base = await url();
  expect(output).toContain("#file=a.ttl");
  const page = await (await fetch(base)).text();
  expect(page).toContain("/@vite/client");
  expect(page).toContain("shell/main.tsx");
  const session = (await (await fetch(`${base}api/session`)).json()) as { initialFile: string };
  expect(session.initialFile).toBe("a.ttl");
}, budget(20_000));

test("a saved guide restarts the server, and a broken one is survived (AC-3, AC-4)", async () => {
  start();
  const base = await url();
  const good = readFileSync(guideFile, "utf8");
  await saveGuideUntil("not: a guide\n", "starts again after the next save");
  await saveGuideUntil(good, "server restarted");
  expect((await fetch(`${base}api/session`)).status).toBe(200);
}, budget(30_000));

test("stopping the command stops its server too (AC-5)", async () => {
  start();
  await url();
  const pids = serverPids();
  expect(pids.length).toBeGreaterThan(0);
  dev.kill("SIGTERM");
  await once(dev, "exit");
  await vi.waitFor(() => expect(pids.filter(isRunning)).toEqual([]), wait);
}, budget(20_000));

test("a bad guide or command line stops it with the app's exit code (AC-4)", async () => {
  writeFileSync(guideFile, "not: a guide\n");
  start();
  expect((await once(dev, "exit"))[0]).toBe(78);
  expect(output).toContain("guide.yaml: version: must be 1");
  start("--nonsense");
  expect((await once(dev, "exit"))[0]).toBe(64);
}, budget(20_000));
