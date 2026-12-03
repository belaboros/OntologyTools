// Shared types of the reasoner: rules, derivations and clashes (FR-3, FR-8, FR-18).
import type { Triple, TripleStore } from "../graph/index.ts";

/** A refuted assumption of the covering-axiom rule, with the clash that refutes it, as a chain. */
export interface Refutation {
  assumption: Triple;
  clash: ClashChain;
}

export interface Derivation {
  rule: string;
  premises: Triple[];
  refutations?: Refutation[];
}

export interface Clash {
  rule: string;
  premises: Triple[];
  refutations?: Refutation[];
}

export type LeafKind = "stated" | "hypothesis" | "assumption";

export interface ChainNode {
  triple: Triple;
  /** "inferred" for an inner node; otherwise the kind of leaf. */
  kind: "inferred" | LeafKind;
  rule?: string;
  children: ChainNode[];
  refutations?: Refutation[];
}

export interface ClashChain {
  rule: string;
  children: ChainNode[];
  refutations?: Refutation[];
}

/** One result of a rule: a triple to add, or (without `triple`) a clash. */
export interface Finding {
  triple?: Triple;
  premises: Triple[];
  refutations?: Refutation[];
}

export interface RuleContext {
  store: TripleStore;
  members(head: string): string[];
}

export interface Rule {
  name: string;
  kind: "triple" | "clash";
  fire(t: Triple, ctx: RuleContext): Finding[];
}
