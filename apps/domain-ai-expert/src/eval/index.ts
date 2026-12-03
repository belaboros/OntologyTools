// Public entry point of the golden-eval component (plan 0008).
export { chatSettings, GoldenItem, GoldenSet, parseGolden } from "./golden.ts";
export { scoreItem, type ItemRun, type Score } from "./score.ts";
export { PASS_RATE, report, resultLine, runGolden, type ItemResult, type RunOptions, type RunSettings } from "./run.ts";
export { parseEvalArgs, USAGE, type EvalPlan } from "./cli.ts";
export { checkReferences, type ReferenceResult } from "./references.ts";
