// The covering-axiom rule beyond OWL 2 RL (FR-3, Q20). For each individual x typed with a union
// (A1 or ... or An), a trial closure adds `x a Ai` with the covering rule switched off (depth 1). A trial
// that produces a new clash refutes Ai (cov-refute, kept as a sub-chain). All but one refuted: infer
// `x a Aj` (cov-one). All refuted: an inconsistency (cov-none).
import { isLiteral, OWL, RDF_TYPE, tripleKey, type Triple } from "../graph/index.ts";
import { buildClashChain, chainSourceOf } from "./chains.ts";
import { Closure } from "./engine.ts";
import type { Refutation, Rule } from "./types.ts";

export const COVERING_RULE_NAMES = ["cov-one", "cov-none", "cov-refute"] as const;

function refutation(base: Closure, rules: readonly Rule[], assumption: Triple): Refutation | undefined {
  const trial = new Closure(base.stated, rules, base);
  trial.assume(assumption, "assumption");
  if (trial.run({ stopOnNewClash: true, knownClashes: base.clashKeys })) return undefined;
  const clash = trial.clashes[trial.clashes.length - 1]!;
  return { assumption, clash: buildClashChain(chainSourceOf(trial), clash) };
}

function decide(closure: Closure, rules: readonly Rule[], typing: Triple, members: string[]): boolean {
  const x = typing[0];
  const refutations: Refutation[] = [];
  const survivors: string[] = [];
  for (const member of members) {
    const ref = refutation(closure, rules, [x, RDF_TYPE, member]);
    if (ref) refutations.push(ref);
    else survivors.push(member);
  }
  if (survivors.length === 1) return closure.add([x, RDF_TYPE, survivors[0]!], { rule: "cov-one", premises: [typing], refutations });
  if (survivors.length === 0) closure.addClash({ rule: "cov-none", premises: [typing], refutations });
  return false;
}

/** One pass over the union typings not decided yet. Returns true if it added a triple. */
export function coveringPass(closure: Closure, rules: readonly Rule[]): boolean {
  let changed = false;
  const ctx = closure.context();
  for (const [union, , list] of closure.store.match(undefined, OWL.unionOf).slice()) {
    const members = ctx.members(list);
    for (const typing of closure.store.match(undefined, RDF_TYPE, union).slice()) {
      const key = tripleKey(typing);
      if (closure.covered.has(key) || isLiteral(typing[0])) continue;
      closure.covered.add(key);
      if (members.some((m) => closure.store.has([typing[0], RDF_TYPE, m]))) continue;
      changed = decide(closure, rules, typing, members) || changed;
    }
  }
  return changed;
}

/** Runs the rules and the covering pass alternately to a fixpoint. */
export function runWithCovering(closure: Closure, rules: readonly Rule[]): void {
  closure.run();
  while (coveringPass(closure, rules)) closure.run();
}
