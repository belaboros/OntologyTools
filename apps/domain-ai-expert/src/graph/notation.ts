// The citation and term notation (plan 0008), shared by the tools, the prompt and the verifier:
// prefixed names, literals, Manchester-style class expressions in parentheses, lists, `[]`, `a`.
import { termExpr, type Expr } from "./expr.ts";
import { renderExpr, renderPredicate } from "./render.ts";
import type { TripleStore } from "./store.ts";
import type { Triple } from "./vocab.ts";

export { termExpr, FRESH_PREFIX, type Expr } from "./expr.ts";
export { parseTerm, parseTriple } from "./notation-parse.ts";

const CANONICAL = { prefixes: {}, canonical: true } as const;

export function renderTerm(store: TripleStore, term: string, prefixes: Readonly<Record<string, string>>): string {
  return renderExpr(termExpr(store, term), { prefixes, canonical: false });
}

export function renderTriple(store: TripleStore, t: Triple, prefixes: Readonly<Record<string, string>>): string {
  const style = { prefixes, canonical: false };
  return `${renderExpr(termExpr(store, t[0]), style)} ${renderPredicate(termExpr(store, t[1]), style)} ${renderExpr(termExpr(store, t[2]), style)}`;
}

/** Prefix-free form that is equal for structurally equal expressions. */
export function canonicalExpr(e: Expr): string {
  return renderExpr(e, CANONICAL);
}

export function canonicalTerm(store: TripleStore, term: string): string {
  return canonicalExpr(termExpr(store, term));
}

export function canonicalTriple(store: TripleStore, t: Triple): string {
  return t.map((term) => canonicalTerm(store, term)).join(" ");
}
