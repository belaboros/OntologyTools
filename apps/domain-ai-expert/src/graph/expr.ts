// The expression model of the citation notation, built from a term in a store: IRIs, literals, fresh
// individuals of a hypothesis, blank-node class expressions (Manchester style), RDF lists and other
// blank nodes (`[]`).
import { listMembers, type TripleStore } from "./store.ts";
import { isBlank, isLiteral, OWL, RDF } from "./vocab.ts";

export type RestrictionOp = "value" | "some" | "only" | "exactly" | "max" | "min";

export type Expr =
  | { kind: "iri"; iri: string }
  | { kind: "literal"; term: string }
  | { kind: "fresh"; name: string }
  | { kind: "restriction"; op: RestrictionOp; prop: Expr; n?: number; filler?: Expr }
  | { kind: "nary"; op: "or" | "and"; items: Expr[] }
  | { kind: "oneOf"; items: Expr[] }
  | { kind: "not"; item: Expr }
  | { kind: "inverse"; prop: Expr }
  | { kind: "list"; items: Expr[] }
  | { kind: "anon" };

/** Fresh individuals of a hypothesis are blank nodes `_:fresh.<name>` in a store. */
export const FRESH_PREFIX = "_:fresh.";

const MAX_DEPTH = 12;

const VALUE_OPS: ReadonlyArray<[string, RestrictionOp]> = [
  [OWL.hasValue, "value"],
  [OWL.someValuesFrom, "some"],
  [OWL.allValuesFrom, "only"],
];

const COUNT_OPS: ReadonlyArray<[string, RestrictionOp, boolean]> = [
  [OWL.qualifiedCardinality, "exactly", true],
  [OWL.maxQualifiedCardinality, "max", true],
  [OWL.minQualifiedCardinality, "min", true],
  [OWL.cardinality, "exactly", false],
  [OWL.maxCardinality, "max", false],
  [OWL.minCardinality, "min", false],
];

function members(store: TripleStore, head: string): string[] {
  return listMembers(store, head, RDF.first, RDF.rest, RDF.nil);
}

function restrictionExpr(store: TripleStore, node: string, prop: string, depth: number): Expr | undefined {
  const propExpr = termExpr(store, prop, depth + 1);
  for (const [pred, op] of VALUE_OPS) {
    const filler = store.object(node, pred);
    if (filler !== undefined) return { kind: "restriction", op, prop: propExpr, filler: termExpr(store, filler, depth + 1) };
  }
  for (const [pred, op, qualified] of COUNT_OPS) {
    const count = store.object(node, pred);
    if (count === undefined) continue;
    const n = Number.parseInt(JSON.parse(count.slice(0, count.lastIndexOf('"') + 1)) as string, 10);
    const onClass = qualified ? store.object(node, OWL.onClass) : undefined;
    return onClass === undefined
      ? { kind: "restriction", op, prop: propExpr, n }
      : { kind: "restriction", op, prop: propExpr, n, filler: termExpr(store, onClass, depth + 1) };
  }
  return undefined;
}

function listExprs(store: TripleStore, head: string, depth: number): Expr[] {
  return members(store, head).map((m) => termExpr(store, m, depth + 1));
}

function blankExpr(store: TripleStore, node: string, depth: number): Expr {
  const prop = store.object(node, OWL.onProperty);
  if (prop !== undefined) return restrictionExpr(store, node, prop, depth) ?? { kind: "anon" };
  const union = store.object(node, OWL.unionOf);
  if (union !== undefined) return { kind: "nary", op: "or", items: listExprs(store, union, depth) };
  const inter = store.object(node, OWL.intersectionOf);
  if (inter !== undefined) return { kind: "nary", op: "and", items: listExprs(store, inter, depth) };
  const oneOf = store.object(node, OWL.oneOf);
  if (oneOf !== undefined) return { kind: "oneOf", items: listExprs(store, oneOf, depth) };
  const complement = store.object(node, OWL.complementOf);
  if (complement !== undefined) return { kind: "not", item: termExpr(store, complement, depth + 1) };
  const inverse = store.object(node, OWL.inverseOf);
  if (inverse !== undefined) return { kind: "inverse", prop: termExpr(store, inverse, depth + 1) };
  if (store.object(node, RDF.first) !== undefined) return { kind: "list", items: listExprs(store, node, depth) };
  return { kind: "anon" };
}

/** The notation expression of a term as it appears in `store`. */
export function termExpr(store: TripleStore, term: string, depth = 0): Expr {
  if (isLiteral(term)) return { kind: "literal", term };
  if (term.startsWith(FRESH_PREFIX)) return { kind: "fresh", name: term.slice(FRESH_PREFIX.length) };
  if (term === RDF.nil) return { kind: "list", items: [] };
  if (!isBlank(term)) return { kind: "iri", iri: term };
  return depth > MAX_DEPTH ? { kind: "anon" } : blankExpr(store, term, depth);
}
