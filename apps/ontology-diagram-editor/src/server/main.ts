// Command-line entry point: `node src/server/main.ts [<file.ttl>] [--root <dir>]`, run through
// `tools/env/with-env.sh ontology-diagram-editor -- npm start -w apps/ontology-diagram-editor -- ...`.
// Exit codes: 64 bad command line or environment, 78 bad design guide (spec 0007 FR-8), 1 cannot listen.
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadGuide, type DesignGuide } from "../guide/load.ts";
import { guidePath, parseCli, startUrl } from "./cli.ts";
import { startServer } from "./http.ts";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const UI_DIR = path.join(APP_DIR, "dist/ui");
const SHIPPED_GUIDE = path.join(APP_DIR, "design-guides/variant-b.yaml");
const EX_CONFIG = 78;

/** The checked design guide, or exit 78 with one line per problem: `<file>: <key>: <reason>`. */
function guideOrExit(): DesignGuide {
  const result = loadGuide(guidePath(process.env, process.cwd(), SHIPPED_GUIDE));
  if (result.ok) return result.guide;
  for (const e of result.errors) console.error(`ontology-diagram-editor: ${e.file}: ${e.key}: ${e.reason}`);
  process.exit(EX_CONFIG);
}

async function main(): Promise<void> {
  const cli = parseCli(process.argv.slice(2), process.env, process.cwd());
  if (!cli.ok) {
    console.error(`ontology-diagram-editor: ${cli.error}`);
    process.exit(64);
  }
  const guide = guideOrExit();
  let server;
  try {
    server = await startServer({ root: cli.root, uiDir: UI_DIR, port: cli.port, guide, ...(cli.file ? { initialFile: cli.file } : {}) });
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
