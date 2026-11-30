// Command-line entry point: `node src/server/main.ts [<file.ttl>] [--root <dir>]`, run through
// `tools/env/with-env.sh ontology-diagram-editor -- npm start -w apps/ontology-diagram-editor -- ...`.
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCli, startUrl } from "./cli.ts";
import { startServer } from "./http.ts";

const UI_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../dist/ui");

async function main(): Promise<void> {
  const cli = parseCli(process.argv.slice(2), process.env, process.cwd());
  if (!cli.ok) {
    console.error(`ontology-diagram-editor: ${cli.error}`);
    process.exit(64);
  }
  let server;
  try {
    server = await startServer({ root: cli.root, uiDir: UI_DIR, port: cli.port, ...(cli.file ? { initialFile: cli.file } : {}) });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const reason = code === "EADDRINUSE" ? `port ${cli.port} is already in use; set DIAGRAM_EDITOR_PORT to another port (0 = any free port)` : String(error);
    console.error(`ontology-diagram-editor: ${reason}`);
    process.exit(1);
  }
  const url = startUrl(server.url, cli.file);
  console.log(`ontology-diagram-editor: ${url}`);
  if (cli.openBrowser && process.platform === "darwin") execFile("open", [url], () => undefined);
  const stop = () => void server.close().then(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

void main();
