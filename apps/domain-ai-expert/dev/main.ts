// `npm run dev -- [<file.ttl>] [--root <dir>]`: the app with live reload (spec 0032).
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseConfig } from "../src/server/config.ts";
import { startDev, StartError } from "./server.ts";

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const DEV_PORT = 5174;
const log = (line: string) => console.log(`domain-ai-expert (dev): ${line}`);

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const parsed = parseConfig(args, process.env, process.cwd(), REPO_DIR);
  if (!parsed.ok) {
    console.error(`domain-ai-expert (dev): ${parsed.error}`);
    process.exit(64);
  }
  const { file, openBrowser } = parsed.config;
  const stopEarly = () => process.exit(0); // while it starts; the server then stops on "exit"
  process.on("SIGINT", stopEarly);
  process.on("SIGTERM", stopEarly);
  const dev = await startDev({ args, env: process.env, port: DEV_PORT, log });
  const url = file ? `${dev.url}#file=${encodeURIComponent(file)}` : dev.url;
  log(url);
  if (openBrowser && process.platform === "darwin") execFile("open", [url], () => undefined);
  process.off("SIGINT", stopEarly);
  process.off("SIGTERM", stopEarly);
  const stop = () => void dev.close().then(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((error: unknown) => {
  if (!(error instanceof StartError)) console.error(error);
  process.exit(error instanceof StartError ? error.exitCode : 1);
});
