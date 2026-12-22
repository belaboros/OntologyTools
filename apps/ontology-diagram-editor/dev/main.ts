// `npm run dev -- [<file.ttl>] [--root <dir>]`: the app with live reload (spec 0027).
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guidePath, parseCli, startUrl } from "../src/server/cli.ts";
import { startDev, StartError } from "./server.ts";

const SHIPPED_GUIDE = fileURLToPath(new URL("../design-guides/variant-b.yaml", import.meta.url));
const DEV_PORT = 5173;
const log = (line: string) => console.log(`ontology-diagram-editor (dev): ${line}`);

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const cli = parseCli(args, process.env, process.cwd());
  if (!cli.ok) {
    console.error(`ontology-diagram-editor (dev): ${cli.error}`);
    process.exit(64);
  }
  const guideFile = path.resolve(guidePath(process.env, process.cwd(), SHIPPED_GUIDE));
  const dev = await startDev({ args, env: process.env, guideFile, port: DEV_PORT, log });
  const url = startUrl(dev.url, cli.file);
  log(url);
  if (cli.openBrowser && process.platform === "darwin") execFile("open", [url], () => undefined);
  const stop = () => void dev.close().then(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((error: unknown) => {
  if (!(error instanceof StartError)) console.error(error);
  process.exit(error instanceof StartError ? error.exitCode : 1);
});
