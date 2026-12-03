// Verification (FR-7 - FR-9): each cited triple is matched by structure against the stated graph, then
// against the closure. Matches are stated or inferred (with chain); anything else, including a label
// used in place of an IRI, is unverified. An answer is flagged when any citation is unverified, or when
// it has neither a citation nor a not-covered marker.
import { canonicalExpr, canonicalTriple, isIri, parseTriple, renderTerm, tripleKey, type Ontology, type Triple } from "../graph/index.ts";
import type { ChainNode, ClashChain, Reasoning } from "../reasoner/index.ts";
import { renderChain, renderer, type RenderedChain } from "./chain-view.ts";
import { extractMarkers } from "./markers.ts";

export interface VerifiedCitation {
  raw: string;
  start: number;
  end: number;
  status: "stated" | "inferred" | "unverified";
  /** The matched triple in the file's notation. */
  triple?: string;
  /** Named elements of the triple, for the side panel (FR-16). */
  iris: string[];
  chain?: RenderedChain;
  unconfirmed: boolean;
  dependsOnInconsistency: boolean;
}

export interface VerifiedAnswer {
  text: string;
  citations: VerifiedCitation[];
  notCovered?: string;
  flags: { unverified: boolean; noEvidence: boolean };
  flagged: boolean;
}

interface Index {
  byShape: Map<string, Triple>;
  clashLeaves: Set<string>;
}

const indexes = new WeakMap<Reasoning, Index>();

function leafKeys(node: ChainNode | ClashChain, out: Set<string>): Set<string> {
  for (const c of node.children) {
    if (c.children.length === 0) out.add(tripleKey(c.triple));
    else leafKeys(c, out);
  }
  for (const r of node.refutations ?? []) leafKeys(r.clash, out);
  return out;
}

function indexOf(reasoning: Reasoning): Index {
  const known = indexes.get(reasoning);
  if (known) return known;
  const byShape = new Map<string, Triple>();
  for (const t of reasoning.store.all()) {
    const shape = canonicalTriple(reasoning.store, t);
    if (!byShape.has(shape) || reasoning.isStated(t)) byShape.set(shape, t);
  }
  const clashLeaves = new Set<string>();
  for (const c of reasoning.clashes) leafKeys(reasoning.clashChain(c), clashLeaves);
  const index = { byShape, clashLeaves };
  indexes.set(reasoning, index);
  return index;
}

function chainLeaves(node: ChainNode): Triple[] {
  return node.children.length === 0 ? [node.triple] : node.children.flatMap(chainLeaves);
}

function mentions(ontology: Ontology, reasoning: Reasoning, t: Triple): string[] {
  return t.filter((term, i) => i !== 1 && isIri(term)).map((term) => renderTerm(reasoning.store, term, ontology.prefixes));
}

function verifyOne(ontology: Ontology, reasoning: Reasoning, index: Index, marker: { raw: string; start: number; end: number }): VerifiedCitation {
  const base = { ...marker, iris: [] as string[], unconfirmed: false, dependsOnInconsistency: false };
  const parsed = parseTriple(marker.raw, ontology.prefixes);
  const found = parsed ? index.byShape.get(parsed.map(canonicalExpr).join(" ")) : undefined;
  if (!found) return { ...base, status: "unverified" };
  const stated = reasoning.isStated(found);
  const chain = stated ? undefined : reasoning.chain(found);
  const leaves = chain ? chainLeaves(chain) : [found];
  const touchesUnconfirmed = (t: Triple) => t.some((term) => ontology.unconfirmed.has(term));
  const out: VerifiedCitation = {
    ...base,
    status: stated ? "stated" : "inferred",
    triple: renderer(ontology, reasoning)(found),
    iris: mentions(ontology, reasoning, found),
    unconfirmed: touchesUnconfirmed(found) || leaves.some(touchesUnconfirmed),
    dependsOnInconsistency: leaves.some((t) => index.clashLeaves.has(tripleKey(t))),
  };
  if (chain) out.chain = renderChain(ontology, reasoning, chain);
  return out;
}

export function verifyAnswer(ontology: Ontology, reasoning: Reasoning, text: string): VerifiedAnswer {
  const markers = extractMarkers(text);
  const index = indexOf(reasoning);
  const citations = markers.citations.map((m) => verifyOne(ontology, reasoning, index, m));
  const flags = { unverified: citations.some((c) => c.status === "unverified"), noEvidence: citations.length === 0 && markers.notCovered === undefined };
  const answer: VerifiedAnswer = { text, citations, flags, flagged: flags.unverified || flags.noEvidence };
  if (markers.notCovered !== undefined) answer.notCovered = markers.notCovered;
  return answer;
}
