// Verdicts of hypothesis triples (FR-11, domain-ai-expert/ADR-1003). A part has `given` triples (which
// set up fresh individuals `_:fresh.<name>`) and `claim` triples. Per part:
//   True    - the claims are in the closure of ontology + given, and that closure adds no clash;
//   False   - ontology + given + claims produces a clash the ontology alone does not have;
//   Unknown - otherwise, which includes every case where a fact is merely missing (open world).
import { tripleKey, type Triple } from "../graph/index.ts";
import { buildChain, buildClashChain, chainSourceOf } from "./chains.ts";
import { runWithCovering } from "./covering.ts";
import { Closure } from "./engine.ts";
import type { Reasoning } from "./reason.ts";
import { RULES } from "./rules.ts";
import type { ChainNode, ClashChain } from "./types.ts";

export type Verdict = "True" | "False" | "Unknown";
export type OverallVerdict = Verdict | "Partly";

export interface HypothesisPart {
  given?: Triple[];
  claim: Triple[];
}

export interface PartVerdict {
  verdict: Verdict;
  /** For True: the chain of each claim triple. */
  evidence: ChainNode[];
  /** For False: the clash that refutes the part. */
  clash?: ClashChain;
}

export interface HypothesisResult {
  parts: PartVerdict[];
  overall: OverallVerdict;
}

function extend(base: Closure, triples: readonly Triple[]): Closure {
  const next = new Closure(base.stated, RULES, base);
  for (const t of triples) next.assume(t, "hypothesis");
  next.covered.clear();
  runWithCovering(next, RULES);
  return next;
}

function newClash(closure: Closure, known: ReadonlySet<string>): ClashChain | undefined {
  const fresh = closure.clashes.find((c) => !known.has(`${c.rule}|${c.premises.map(tripleKey).join("|")}`));
  return fresh ? buildClashChain(chainSourceOf(closure), fresh) : undefined;
}

export function checkPart(reasoning: Reasoning, part: HypothesisPart): PartVerdict {
  const base = reasoning.closure;
  const withGiven = extend(base, part.given ?? []);
  const givenClash = newClash(withGiven, base.clashKeys);
  if (givenClash) return { verdict: "False", evidence: [], clash: givenClash };
  if (part.claim.every((t) => withGiven.store.has(t))) {
    const source = chainSourceOf(withGiven);
    return { verdict: "True", evidence: part.claim.map((t) => buildChain(source, t)) };
  }
  const clash = newClash(extend(withGiven, part.claim), withGiven.clashKeys);
  return clash ? { verdict: "False", evidence: [], clash } : { verdict: "Unknown", evidence: [] };
}

export function overallVerdict(verdicts: readonly Verdict[]): OverallVerdict {
  const first = verdicts[0];
  if (first === undefined) return "Unknown";
  return verdicts.every((v) => v === first) ? first : "Partly";
}

export function checkHypotheses(reasoning: Reasoning, parts: readonly HypothesisPart[]): HypothesisResult {
  const results = parts.map((p) => checkPart(reasoning, p));
  return { parts: results, overall: overallVerdict(results.map((r) => r.verdict)) };
}
