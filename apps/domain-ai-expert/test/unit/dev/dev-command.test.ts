// Development mode (spec 0032), tested as the real command in its own process: the page comes from the sources
// and the API from the normal server. Nothing here calls Claude.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { budget } from "../../support/perf-budget.ts";

const COMMAND = fileURLToPath(new URL("../../../dev/main.ts", import.meta.url));
const SERVER_FILE = fileURLToPath(new URL("../../../src/server/logger.ts", import.meta.url));
const wait = { timeout: budget(10_000), interval: 50 };
let root: string;
let dev: ChildProcess;
let output: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "expert-dev-"));
  writeFileSync(join(root, "a.ttl"), "");
});
afterEach(async () => {
  if (dev.exitCode === null) {
    const exited = once(dev, "exit");
    dev.kill("SIGTERM");
    await exited;
  }
  rmSync(root, { recursive: true, force: true });
});

function start(...args: string[]): void {
  const env = { ...process.env, INIT_CWD: root, DOMAIN_EXPERT_OPEN_BROWSER: "false", ANTHROPIC_API_KEY: "" };
  dev = spawn(process.execPath, [COMMAND, "--root", root, ...args], { env, stdio: ["ignore", "pipe", "pipe"] });
  output = "";
  for (const stream of [dev.stdout!, dev.stderr!]) stream.setEncoding("utf8").on("data", (text: string) => (output += text));
}

const url = () => vi.waitFor(() => /http:\/\/127\.0\.0\.1:\d+\//.exec(output)?.[0] ?? expect.fail(`no address in: ${output}`), wait);
const serverPids = () => spawnSync("pgrep", ["-P", String(dev.pid)], { encoding: "utf8" }).stdout.split("\n").filter(Boolean).map(Number);

function isRunning(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

test("serves the sources with live reload and passes the API through (AC-2)", async () => {
  start("a.ttl");
  const base = await url();
  expect(output).toContain("#file=a.ttl");
  const page = await (await fetch(base)).text();
  expect(page).toContain("/@vite/client");
  expect(page).toContain("main.tsx");
  const files = (await (await fetch(`${base}api/files`)).json()) as { initial: string };
  expect(files.initial).toBe("a.ttl");
}, budget(20_000));

test("a saved server file restarts the server (AC-3)", async () => {
  start();
  const base = await url();
  // Only the time changes, never the content. A save right after the start can come before the watcher.
  await vi.waitFor(() => {
    utimesSync(SERVER_FILE, new Date(), new Date());
    return vi.waitFor(() => expect(output).toContain("server restarted"), { timeout: 2000, interval: 50 });
  }, wait);
  expect((await fetch(`${base}api/files`)).status).toBe(200);
}, budget(30_000));

test("stopping the command stops its server too, and a bad command line gives 64 (AC-4)", async () => {
  start();
  await url();
  const pids = serverPids();
  expect(pids.length).toBeGreaterThan(0);
  dev.kill("SIGTERM");
  await once(dev, "exit");
  await vi.waitFor(() => expect(pids.filter(isRunning)).toEqual([]), wait);
  start("--nonsense");
  expect((await once(dev, "exit"))[0]).toBe(64);
}, budget(20_000));
