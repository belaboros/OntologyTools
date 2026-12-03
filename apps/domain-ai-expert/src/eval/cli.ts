// The eval command line (spec 0010, FR-13): which golden file and ontology to use, the pass rule, and
// whether to check the references offline. Paths resolve against the directory `npm run` started in.
import path from "node:path";
import { parseArgs } from "node:util";
import { PASS_RATE } from "./run.ts";

export interface EvalPlan {
  golden: string;
  ontology: string;
  /** The pass rule as a fraction: pass when passed/total ≥ passRate. */
  passRate: number;
  offline: boolean;
  only?: string[];
  record?: string;
}

export const USAGE = "[--golden <file>] [--ontology <file>] [--pass-rate <percent>] [--offline] [--only <id,...>] [--record <dir>]";

const OPTIONS = {
  golden: { type: "string" },
  ontology: { type: "string" },
  "pass-rate": { type: "string" },
  offline: { type: "boolean" },
  only: { type: "string" },
  record: { type: "string" },
} as const;

/** A percentage 0–100 as a fraction, or undefined when the text is not one. */
function percent(text: string): number | undefined {
  if (!/^[\d.]+$/.test(text)) return undefined;
  const value = Number(text);
  return Number.isFinite(value) && value <= 100 ? value / 100 : undefined;
}

export function parseEvalArgs(argv: string[], cwd: string, appDir: string): EvalPlan | { error: string } {
  let values;
  try {
    ({ values } = parseArgs({ args: argv, options: OPTIONS, strict: true, allowPositionals: false }));
  } catch (err) {
    return { error: `${(err as Error).message}; use ${USAGE}` };
  }
  const passRate = values["pass-rate"] === undefined ? PASS_RATE : percent(values["pass-rate"]);
  if (passRate === undefined) return { error: "--pass-rate must be a number from 0 to 100" };
  const plan: EvalPlan = {
    golden: values.golden ? path.resolve(cwd, values.golden) : path.join(appDir, "eval/golden.yaml"),
    ontology: values.ontology ? path.resolve(cwd, values.ontology) : path.join(appDir, "test/fixtures/acme-v2.owl.ttl"),
    passRate,
    offline: values.offline ?? false,
  };
  if (values.only !== undefined) plan.only = values.only.split(",").map((s) => s.trim()).filter(Boolean);
  if (values.record !== undefined) plan.record = path.resolve(cwd, values.record);
  return plan;
}
