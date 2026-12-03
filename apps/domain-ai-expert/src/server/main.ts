// Entry point: `node src/server/main.ts [<file.ttl>] [--root <dir>]`, run through
// `tools/env/with-env.sh domain-ai-expert -- npm start -w apps/domain-ai-expert -- ...`.
// Exit codes: 64 bad command line or environment, 1 cannot listen.
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseConfig } from "./config.ts";
import { startServer } from "./http.ts";
import { createLogger } from "./logger.ts";
import { modelFor } from "./model.ts";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const REPO_DIR = path.resolve(APP_DIR, "../..");

async function main(): Promise<void> {
  const logger = createLogger(process.env);
  const parsed = parseConfig(process.argv.slice(2), process.env, process.cwd(), REPO_DIR);
  if (!parsed.ok) {
    logger.error(parsed.error);
    process.exit(64);
  }
  const { config } = parsed;
  const model = await modelFor(process.env, config, (w) => logger.warn(w));
  let server;
  try {
    server = await startServer({ config, uiDir: path.join(APP_DIR, "dist/ui"), model, logger });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    logger.error(code === "EADDRINUSE" ? `port ${config.port} is already in use; set DOMAIN_EXPERT_PORT to another port (0 = any free port)` : String(error));
    process.exit(1);
  }
  const url = config.file ? `${server.url}#file=${encodeURIComponent(config.file)}` : server.url;
  console.log(`domain-ai-expert: ${url}`);
  if (config.openBrowser && process.platform === "darwin") execFile("open", [url], () => undefined);
  const stop = () => void server.close().then(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

void main();
