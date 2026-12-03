// Chains (FR-8): the tree from an inferred triple or a clash through rules and premises down to stated
// triples (or hypothesis / assumption leaves in check_statement and covering trials).
import { tripleKey, type Triple } from "../graph/index.ts";
import type { Closure } from "./engine.ts";
import type { ChainNode, Clash, ClashChain, Derivation } from "./types.ts";

export interface ChainSource {
  derivation(t: Triple): Derivation | undefined;
  leafKind(t: Triple): ChainNode["kind"];
}

export function chainSourceOf(closure: Closure): ChainSource {
  const assumption = closure.assumption ? tripleKey(closure.assumption) : undefined;
  return {
    derivation: (t) => closure.derivations.get(tripleKey(t)),
    leafKind: (t) => {
      const key = tripleKey(t);
      if (key === assumption) return "assumption";
      return closure.hypotheses.has(key) ? "hypothesis" : "stated";
    },
  };
}

export function buildChain(source: ChainSource, t: Triple, memo = new Map<string, ChainNode>()): ChainNode {
  const key = tripleKey(t);
  const known = memo.get(key);
  if (known) return known;
  const d = source.derivation(t);
  const node: ChainNode = d
    ? { triple: t, kind: "inferred", rule: d.rule, children: d.premises.map((p) => buildChain(source, p, memo)) }
    : { triple: t, kind: source.leafKind(t), children: [] };
  if (d?.refutations) node.refutations = d.refutations;
  memo.set(key, node);
  return node;
}

export function buildClashChain(source: ChainSource, c: Clash): ClashChain {
  const memo = new Map<string, ChainNode>();
  const chain: ClashChain = { rule: c.rule, children: c.premises.map((p) => buildChain(source, p, memo)) };
  if (c.refutations) chain.refutations = c.refutations;
  return chain;
}
