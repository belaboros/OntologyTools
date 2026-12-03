// Public entry point of the reasoner component (plan 0008).
export type { ChainNode, Clash, ClashChain, Derivation, LeafKind, Refutation, Rule } from "./types.ts";
export { RULES, RULE_NAMES } from "./rules.ts";
export { chainOf, reason, type Reasoning } from "./reason.ts";
export { checkHypotheses, checkPart, overallVerdict, type HypothesisPart, type HypothesisResult, type OverallVerdict, type PartVerdict, type Verdict } from "./hypothesis.ts";
