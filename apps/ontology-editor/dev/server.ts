// Development mode (spec 0027): Vite serves the UI from its sources and reloads the page after a
// save. It passes /api to the normal server, which runs as a child process on a free port and is
// restarted when its own code or the design guide changes.
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer as createNetServer, type AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "127.0.0.1";
const DEBOUNCE_MS = 100;
const START_TIMEOUT_MS = 10_000;

export interface DevOptions {
  /** Arguments of the app: `[<file.ttl>] [--root <dir>]`. */
  args: readonly string[];
  env: Record<string, string | undefined>;
  /** The design guide in use; saving it restarts the server. */
  guideFile: string;
  /** First port to try for the page; the next free one is used when it is taken. */
  port: number;
  log: (line: string) => void;
}

export interface DevServer {
  url: string;
  close(): Promise<void>;
}

/** The server could not start; `exitCode` is the server's own (64 bad command line, 78 bad guide). */
export class StartError extends Error {
  readonly exitCode: number;
  constructor(exitCode: number) {
    super(`The server stopped with exit code ${exitCode}`);
    this.exitCode = exitCode;
  }
}

async function freePort(): Promise<number> {
  const probe = createNetServer();
  probe.listen(0, HOST);
  await once(probe, "listening");
  const { port } = probe.address() as AddressInfo;
  probe.close();
  await once(probe, "close");
  return port;
}

function startApi(options: DevOptions, port: number): ChildProcess {
  const env = { ...options.env, ONTOLOGY_EDITOR_PORT: String(port), ONTOLOGY_EDITOR_OPEN_BROWSER: "false" };
  // stdout only says the internal address, which nobody should open.
  return spawn(process.execPath, [path.join(APP_DIR, "src/server/main.ts"), ...options.args], { env, stdio: ["ignore", "ignore", "inherit"] });
}

const hasExited = (child: ChildProcess) => child.exitCode !== null || child.signalCode !== null;

async function answers(port: number): Promise<boolean> {
  return fetch(`http://${HOST}:${port}/api/session`).then((r) => r.ok, () => false);
}

async function untilReady(child: ChildProcess, port: number): Promise<void> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!(await answers(port))) {
    if (hasExited(child)) throw new StartError(child.exitCode ?? 1);
    if (Date.now() > deadline) throw new Error("The server did not answer in time");
    await new Promise((done) => setTimeout(done, 50));
  }
}

async function stop(child: ChildProcess): Promise<void> {
  if (hasExited(child)) return;
  const exited = once(child, "exit");
  child.kill("SIGTERM");
  await exited;
}

async function startVite(options: DevOptions, apiPort: number): Promise<ViteDevServer> {
  const vite = await createServer({
    configFile: path.join(APP_DIR, "vite.config.ts"),
    root: path.join(APP_DIR, "src/ui"),
    logLevel: "warn",
    server: {
      host: HOST,
      port: options.port,
      proxy: { "/api": { target: `http://${HOST}:${apiPort}`, changeOrigin: true } },
      fs: { allow: [path.join(APP_DIR, "src"), path.join(APP_DIR, "node_modules"), path.resolve(APP_DIR, "../../node_modules")] },
    },
  });
  return vite.listen();
}

export async function startDev(options: DevOptions): Promise<DevServer> {
  const apiPort = await freePort();
  let api = startApi(options, apiPort);
  // Vite has its own SIGTERM handler that can end this process before close() is done.
  process.on("exit", () => api.kill());
  await untilReady(api, apiPort).catch(async (error: unknown) => {
    await stop(api);
    throw error;
  });
  const vite = await startVite(options, apiPort);

  const restart = async () => {
    await stop(api);
    api = startApi(options, apiPort);
    try {
      await untilReady(api, apiPort);
      options.log("server restarted");
      vite.ws.send({ type: "full-reload" });
    } catch (error) {
      options.log(`${(error as Error).message}; it starts again after the next save`);
    }
  };
  const serverPaths = ["src/server", "src/api", "src/guide"].map((dir) => path.join(APP_DIR, dir));
  let timer: NodeJS.Timeout | undefined;
  let restarts = Promise.resolve();
  vite.watcher.add([...serverPaths, options.guideFile]);
  // Every event, so that new and deleted server files count too.
  vite.watcher.on("all", (_event, file) => {
    if (file !== options.guideFile && !serverPaths.some((dir) => file.startsWith(dir + path.sep))) return;
    clearTimeout(timer);
    timer = setTimeout(() => (restarts = restarts.then(restart)), DEBOUNCE_MS);
  });

  return {
    url: `http://${HOST}:${(vite.httpServer!.address() as AddressInfo).port}/`,
    close: async () => {
      clearTimeout(timer);
      await vite.close();
      await restarts;
      await stop(api);
    },
  };
}
