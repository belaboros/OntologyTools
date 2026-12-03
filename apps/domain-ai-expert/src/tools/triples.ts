// How a triple appears in a tool result: the notation, stated or inferred, unconfirmed (FR-12), a short
// chain for inferred triples when the scope shows technical detail, and the level filter (FR-14).
import { isBlank, isIri, renderTriple, termExpr, type Expr, type Triple } from "../graph/index.ts";
import type { ChainNode } from "../reasoner/index.ts";
import { allowedElement, includeChains, type Evidence, type ToolScope } from "./context.ts";

export interface EvidenceTriple {
  triple: string;
  status: "stated" | "inferred";
  unconfirmed?: true;
  chain?: ChainView;
}

export interface ChainView {
  rule: string;
  from: (ChainView | string)[];
}

const CHAIN_DEPTH = 4;

function exprIris(e: Expr, out: string[]): void {
  switch (e.kind) {
    case "iri": out.push(e.iri); break;
    case "restriction": exprIris(e.prop, out); if (e.filler) exprIris(e.filler, out); break;
    case "nary": case "oneOf": case "list": e.items.forEach((i) => exprIris(i, out)); break;
    case "not": exprIris(e.item, out); break;
    case "inverse": exprIris(e.prop, out); break;
    default: break;
  }
}

/** Every IRI a triple mentions, including those inside blank-node class expressions. */
export function irisOf(evidence: Evidence, t: Triple): string[] {
  const out: string[] = [];
  for (const term of t) {
    if (isIri(term)) out.push(term);
    else if (isBlank(term)) exprIris(termExpr(evidence.reasoning.store, term), out);
  }
  return out;
}

export function allowedTriple(evidence: Evidence, scope: ToolScope, t: Triple): boolean {
  return irisOf(evidence, t).every((iri) => allowedElement(evidence, scope, iri));
}

function chainLeaves(node: ChainNode, out: Triple[] = []): Triple[] {
  if (node.children.length === 0) out.push(node.triple);
  for (const c of node.children) chainLeaves(c, out);
  return out;
}

export function isUnconfirmedTriple(evidence: Evidence, t: Triple): boolean {
  const { unconfirmed } = evidence.ontology;
  if (unconfirmed.size === 0) return false;
  const touches = (x: Triple) => irisOf(evidence, x).some((iri) => unconfirmed.has(iri));
  if (touches(t)) return true;
  if (evidence.reasoning.isStated(t)) return false;
  return chainLeaves(evidence.reasoning.chain(t)).some(touches);
}

export function render(evidence: Evidence, t: Triple): string {
  return renderTriple(evidence.reasoning.store, t, evidence.ontology.prefixes);
}

function chainView(evidence: Evidence, node: ChainNode, depth: number): ChainView | string {
  if (node.children.length === 0 || depth >= CHAIN_DEPTH) return render(evidence, node.triple);
  return { rule: node.rule ?? "?", from: node.children.map((c) => chainView(evidence, c, depth + 1)) };
}

export function evidenceTriple(evidence: Evidence, scope: ToolScope, t: Triple): EvidenceTriple {
  const stated = evidence.reasoning.isStated(t);
  const out: EvidenceTriple = { triple: render(evidence, t), status: stated ? "stated" : "inferred" };
  if (isUnconfirmedTriple(evidence, t)) out.unconfirmed = true;
  if (!stated && includeChains(scope)) {
    const view = chainView(evidence, evidence.reasoning.chain(t), 0);
    if (typeof view !== "string") out.chain = view;
  }
  return out;
}

/** The allowed triples among `triples`, as evidence, at most `limit`. */
export function evidenceList(evidence: Evidence, scope: ToolScope, triples: readonly Triple[], limit = 60): EvidenceTriple[] {
  return triples.filter((t) => allowedTriple(evidence, scope, t)).slice(0, limit).map((t) => evidenceTriple(evidence, scope, t));
}
