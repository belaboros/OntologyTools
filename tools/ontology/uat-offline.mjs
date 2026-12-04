// Helpers for the offline UAT tests (uat-0010.test.mjs, uat-0011.test.mjs, uat-0013.test.mjs; ADR-1022): run the domain-ai-expert
// eval command with --offline and no API key, and split a UAT file into its items.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const EVAL = path.join(ROOT, "apps/domain-ai-expert/src/eval/main.ts");
export const DATA = path.join(ROOT, "data/ontology-acme-analytical-platform");
export const V3 = path.join(DATA, "acme-analytical-platform-v3.owl.ttl");
export const README = path.join(DATA, "UAT/README.md");

/**
 * Runs the eval command offline on `golden` and `ontology`, with no ANTHROPIC_API_KEY in its environment.
 * @returns {{ code: number | null, out: string }}
 */
export function runOffline({ golden, ontology = V3 }) {
  const env = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };
  const r = spawnSync(process.execPath, [EVAL, "--offline", "--golden", golden, "--ontology", ontology], { cwd: ROOT, encoding: "utf8", env });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

/** The items of a UAT file as raw text blocks keyed by id; the app's golden schema parses them in the offline run. */
export function uatBlocks(file) {
  const text = fs.readFileSync(file, "utf8");
  return new Map(
    text
      .split(/^- id: /m)
      .slice(1)
      .map((block) => [block.split("\n")[0].trim(), block]),
  );
}
