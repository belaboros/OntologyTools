// `npm run eval -w apps/domain-ai-expert -- [options]` (USAGE in cli.ts), run through
// `tools/env/with-env.sh domain-ai-expert -- ...`. By default runs eval/golden.yaml against the committed ACME
// fixture with the live Claude API (it costs money); --golden, --ontology and --pass-rate pick another set,
// ontology and pass rule (spec 0010). Exit codes: 0 pass rate reached (default 90 %), 1 below, 2 no
// ANTHROPIC_API_KEY, 64 bad command line. The key's value is never read here: only whether it is set.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AnthropicModelClient, RecordingModelClient, type Effort, type ModelClient } from "../model/index.ts";
import { parseEvalArgs, type EvalPlan } from "./cli.ts";
import { parseGolden, type GoldenItem } from "./golden.ts";
import { checkReferences } from "./references.ts";
import { report, resultLine, runGolden } from "./run.ts";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const EFFORTS = ["low", "medium", "high", "xhigh", "max"];

/** --only takes full ids or their leading code, e.g. S5 for S5-dev-to-prd. */
function select(items: GoldenItem[], only: string[] | undefined): GoldenItem[] {
  if (!only) return items;
  return items.filter((item) => only.some((o) => item.id === o || item.id.startsWith(`${o}-`)));
}

function fail(code: number, message: string): never {
  console.error(`domain-ai-expert eval: ${message}`);
  process.exit(code);
}

type Env = Readonly<Record<string, string | undefined>>;

function modelSettings(env: Env): { modelId: string; effort: Effort; fallbacks: boolean } {
  const effort = (env.DOMAIN_EXPERT_EFFORT?.trim() || "medium") as Effort;
  if (!EFFORTS.includes(effort)) fail(64, `DOMAIN_EXPERT_EFFORT must be one of ${EFFORTS.join(", ")}`);
  return { modelId: env.CLAUDE_MODEL?.trim() || "claude-opus-5-5", effort, fallbacks: env.DOMAIN_EXPERT_FALLBACKS?.trim() !== "off" };
}

/** Wraps the live client in one recorder per item when --record is given; save() writes them. */
function recorders(live: ModelClient, dir: string | undefined) {
  const byId = new Map<string, RecordingModelClient>();
  return {
    model: (item: GoldenItem): ModelClient => {
      if (!dir) return live;
      const recorder = new RecordingModelClient(live, `golden ${item.id}: ${item.input}`);
      byId.set(item.id, recorder);
      return recorder;
    },
    save: async () => {
      if (!dir) return;
      await mkdir(dir, { recursive: true });
      for (const [id, recorder] of byId) await writeFile(path.join(dir, `${id}.json`), recorder.serialize());
    },
  };
}

/** Runs the golden set live against Claude and exits with the pass rule's code. */
async function runLive(plan: EvalPlan, env: Env): Promise<never> {
  if (!env.ANTHROPIC_API_KEY?.trim()) fail(2, "ANTHROPIC_API_KEY is not set. Put it in the root .env and run through tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert");
  const { modelId, effort, fallbacks } = modelSettings(env);
  const inputs = await readInputs(plan);
  const items = select(inputs.items, plan.only);
  if (items.length === 0) fail(64, "--only matched no golden item");
  const live = new AnthropicModelClient({ model: modelId, effort, fallbacks, maxTokens: 64000 });
  const record = recorders(live, plan.record);
  const file = path.basename(plan.ontology);
  console.log(`Golden set ${path.basename(plan.golden)}: ${items.length} item(s) against ${file} with ${modelId} (effort ${effort})`);
  const results = await runGolden({
    items,
    file,
    text: inputs.text,
    model: record.model,
    settings: { modelId, maxToolCalls: Number(env.DOMAIN_EXPERT_MAX_TOOL_CALLS) || 10, env: { DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK: env.DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK, DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK: env.DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK } },
    onResult: (r) => console.log(resultLine(r)),
  });
  await record.save();
  const out = report(results, plan.passRate);
  console.log(out.summary);
  process.exit(out.exitCode);
}

/** Reads and parses the golden file and the ontology text; exits 1 naming the file that fails. */
async function readInputs(plan: EvalPlan): Promise<{ items: GoldenItem[]; text: string }> {
  let items: GoldenItem[] = [];
  let text = "";
  try {
    items = parseGolden(await readFile(plan.golden, "utf8"));
  } catch (err) {
    fail(1, `${plan.golden}: ${(err as Error).message}`);
  }
  try {
    text = await readFile(plan.ontology, "utf8");
  } catch (err) {
    fail(1, `${plan.ontology}: ${(err as Error).message}`);
  }
  return { items, text };
}

/** Checks the golden set's IRIs and reference verdicts with the reasoner alone: no Claude, no key. */
async function runOffline(plan: EvalPlan): Promise<never> {
  if (plan.record || process.argv.includes("--pass-rate")) console.warn("domain-ai-expert eval: --record and --pass-rate are ignored with --offline");
  const { items, text } = await readInputs(plan);
  const selected = select(items, plan.only);
  if (selected.length === 0) fail(64, "--only matched no golden item");
  const out = checkReferences(selected, text);
  if (!out.ok) fail(1, `${plan.ontology}: ${out.error}`);
  for (const r of out.results) console.log(r.pass ? `PASS ${r.id}` : `FAIL ${r.id} — ${r.reasons.join("; ")}`);
  const passed = out.results.filter((r) => r.pass).length;
  console.log(`${passed}/${out.results.length} references hold (${path.basename(plan.golden)} on ${path.basename(plan.ontology)}, offline)`);
  process.exit(passed === out.results.length ? 0 : 1);
}

async function main(): Promise<void> {
  const env: Env = process.env;
  const plan = parseEvalArgs(process.argv.slice(2), env.INIT_CWD || process.cwd(), APP_DIR);
  if ("error" in plan) fail(64, plan.error);
  if (plan.offline) await runOffline(plan);
  await runLive(plan, env);
}

void main();
