// Reasoning over a stated triple store: the closure, one derivation per inferred triple, the clashes.
import { tripleKey, type Triple, type TripleStore } from "../graph/index.ts";
import { buildChain, buildClashChain, chainSourceOf } from "./chains.ts";
import { runWithCovering } from "./covering.ts";
import { Closure } from "./engine.ts";
import { RULES } from "./rules.ts";
import type { ChainNode, Clash, ClashChain, Derivation } from "./types.ts";

export interface Reasoning {
  /** Stated plus inferred triples. */
  store: TripleStore;
  stated: TripleStore;
  clashes: Clash[];
  isStated(t: Triple): boolean;
  derivation(t: Triple): Derivation | undefined;
  /** Inferred triples in the order they were derived. */
  inferred(): Triple[];
  chain(t: Triple): ChainNode;
  clashChain(c: Clash): ClashChain;
  /** The underlying closure, for hypothesis checks. */
  closure: Closure;
}

export function reasoningOf(closure: Closure): Reasoning {
  return {
    store: closure.store,
    stated: closure.stated,
    clashes: closure.clashes,
    isStated: (t) => closure.stated.has(t),
    derivation: (t) => closure.derivations.get(tripleKey(t)),
    inferred: () => closure.store.all().filter((t) => !closure.stated.has(t)),
    chain: (t) => buildChain(chainSourceOf(closure), t),
    clashChain: (c) => buildClashChain(chainSourceOf(closure), c),
    closure,
  };
}

export function closeStore(stated: TripleStore): Closure {
  const closure = new Closure(stated, RULES);
  runWithCovering(closure, RULES);
  return closure;
}

export function reason(stated: TripleStore): Reasoning {
  return reasoningOf(closeStore(stated));
}

export function chainOf(reasoning: Reasoning, t: Triple): ChainNode {
  return reasoning.chain(t);
}
