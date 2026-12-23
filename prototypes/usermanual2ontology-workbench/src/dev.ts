// Live reload: runs the server and restarts it when its own code changes. It never interrupts Claude while it is
// reading the manuals, because that costs money.
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { watch } from "node:fs";
import path from "node:path";
import { needsRestart } from "./restart.ts";

const port = Number(process.env.PORT ?? 5190);
const start = (): ChildProcess => spawn(process.execPath, [path.join(import.meta.dirname, "server.ts"), ...process.argv.slice(2)], { env: { ...process.env, LIVE: "1" }, stdio: "inherit" });
const hasExited = (child: ChildProcess): boolean => child.exitCode !== null || child.signalCode !== null;
const isReading = (): Promise<boolean> => fetch(`http://127.0.0.1:${port}/api/progress`).then(async (r) => ((await r.json()) as { running: boolean }).running, () => false);

let server = start();
let isStopping = false;
server.once("exit", (code) => { if (!isStopping && code) process.exit(code); }); // for example the port is in use

async function restart(): Promise<void> {
  if (!hasExited(server) && await isReading()) {
    console.log("Live reload: Claude is reading, so the server restarts afterwards.");
    while (await isReading()) await new Promise((r) => setTimeout(r, 1000));
  }
  server.removeAllListeners("exit");
  if (!hasExited(server)) { const exited = once(server, "exit"); server.kill(); await exited; }
  console.log("Live reload: the server code has changed, starting it again.");
  server = start(); // if the code is broken, the server stops and starts again after the next save
}

let timer: NodeJS.Timeout | undefined;
let restarts = Promise.resolve();
watch(import.meta.dirname, (_event, name) => {
  if (!name || !needsRestart(name)) return;
  clearTimeout(timer);
  timer = setTimeout(() => { restarts = restarts.then(restart); }, 150);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => { isStopping = true; server.kill(); process.exit(0); });
process.on("exit", () => server.kill());
