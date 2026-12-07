// Runs the domain-ai-expert eval command offline (ADR-1022 point 3, spec 0015): reasoner only, with no
// ANTHROPIC_API_KEY and no network, as a child process. Used by the pre-commit UAT hook (uat-hook.mjs),
// the reasoner checks (reasoner-checks.mjs) and the generic suite (ontology-uat.test.mjs).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const EVAL = path.join(ROOT, "apps/domain-ai-expert/src/eval/main.ts");

/**
 * Runs the eval command offline on `golden` and `ontology`, with only PATH and HOME in its environment.
 * @param {{ golden: string, ontology: string }} files
 * @returns {{ code: number | null, out: string }}
 */
export function runOffline({ golden, ontology }) {
  const env = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };
  const r = spawnSync(process.execPath, [EVAL, "--offline", "--golden", golden, "--ontology", ontology], { cwd: ROOT, encoding: "utf8", env });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

/** @param {string} out the eval command's output @returns {string[]} the ids of its `FAIL <id>` lines. */
export function failedItems(out) {
  return [...out.matchAll(/^FAIL (\S+)/gm)].map((m) => m[1]);
}
