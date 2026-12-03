// `npm run eval -w apps/domain-ai-expert -- [--only <id,...>] [--record <dir>]`, run through
// `tools/env/with-env.sh domain-ai-expert -- ...`. Runs eval/golden.yaml against the committed ACME fixture
// with the live Claude API (it costs money). Exit codes: 0 pass rate ≥ 90 %, 1 below, 2 no
// ANTHROPIC_API_KEY, 64 bad command line. The key's value is never read here: only whether it is set.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AnthropicModelClient, RecordingModelClient, type Effort, type ModelClient } from "../model/index.ts";
import { parseGolden, type GoldenItem } from "./golden.ts";
import { report, resultLine, runGolden } from "./run.ts";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const GOLDEN = path.join(APP_DIR, "eval/golden.yaml");
const FIXTURE = "acme-v2.owl.ttl";
const EFFORTS = ["low", "medium", "high", "xhigh", "max"];

interface Args {
  only?: string[];
  record?: string;
}

function parseArgs(argv: string[]): Args | string {
  const args: Args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const value = argv[i + 1];
    if (argv[i] === "--only" && value) args.only = value.split(",").map((s) => s.trim()).filter(Boolean);
    else if (argv[i] === "--record" && value) args.record = value;
    else return `unknown or incomplete option ${argv[i]}; use [--only <id,...>] [--record <dir>]`;
    i += 1;
  }
  return args;
}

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

async function main(): Promise<void> {
  const env: Env = process.env;
  const args = parseArgs(process.argv.slice(2));
  if (typeof args === "string") fail(64, args);
  if (!env.ANTHROPIC_API_KEY?.trim()) fail(2, "ANTHROPIC_API_KEY is not set. Put it in the root .env and run through tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert");
  const { modelId, effort, fallbacks } = modelSettings(env);
  const items = select(parseGolden(await readFile(GOLDEN, "utf8")), args.only);
  if (items.length === 0) fail(64, "--only matched no golden item");
  const live = new AnthropicModelClient({ model: modelId, effort, fallbacks, maxTokens: 64000 });
  const record = recorders(live, args.record ? path.resolve(env.INIT_CWD || process.cwd(), args.record) : undefined);
  console.log(`Golden set: ${items.length} item(s) against ${FIXTURE} with ${modelId} (effort ${effort})`);
  const results = await runGolden({
    items,
    file: FIXTURE,
    text: await readFile(path.join(APP_DIR, "test/fixtures", FIXTURE), "utf8"),
    model: record.model,
    settings: { modelId, maxToolCalls: Number(env.DOMAIN_EXPERT_MAX_TOOL_CALLS) || 10, env: { DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK: env.DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK, DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK: env.DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK } },
    onResult: (r) => console.log(resultLine(r)),
  });
  await record.save();
  const out = report(results);
  console.log(out.summary);
  process.exit(out.exitCode);
}

void main();
