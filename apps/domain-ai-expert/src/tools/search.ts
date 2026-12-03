// search (FR-4): keyword search over local names and literal annotations, case-insensitive. Score:
// exact label > exact local name > label prefix > match in label or local name > match in another text
// annotation (definition, comment, ...).
import { isLiteral, literalParts, localName, RDFS, renderTerm, type ElementInfo } from "../graph/index.ts";
import { allowedElement, type Evidence, type ToolScope } from "./context.ts";

export interface SearchHit {
  iri: string;
  label?: string;
  level: number;
  unconfirmed?: true;
  score: number;
  matched: string;
  text?: string;
}

interface Match {
  score: number;
  matched: string;
  text?: string;
}

function labelMatch(info: ElementInfo, term: string): Match | undefined {
  const labels = info.labels.map((l) => l.toLowerCase());
  if (labels.includes(term)) return { score: 100, matched: "label" };
  const name = localName(info.iri).toLowerCase();
  if (name === term) return { score: 90, matched: "local name" };
  if (labels.some((l) => l.startsWith(term))) return { score: 70, matched: "label" };
  if (labels.some((l) => l.includes(term))) return { score: 50, matched: "label" };
  if (name.includes(term)) return { score: 50, matched: "local name" };
  return undefined;
}

function annotationMatch(evidence: Evidence, iri: string, term: string): Match | undefined {
  const { store, prefixes } = evidence.ontology;
  for (const [, p, o] of store.match(iri)) {
    if (!isLiteral(o) || p === RDFS.label) continue;
    const text = literalParts(o).text;
    if (text.toLowerCase().includes(term)) return { score: 30, matched: renderTerm(store, p, prefixes), text };
  }
  return undefined;
}

function bestMatch(evidence: Evidence, info: ElementInfo, terms: string[]): Match | undefined {
  let best: Match | undefined;
  let hits = 0;
  for (const term of terms) {
    const m = labelMatch(info, term) ?? annotationMatch(evidence, info.iri, term);
    if (!m) continue;
    hits += 1;
    if (!best || m.score > best.score) best = m;
  }
  return best && { ...best, score: best.score + (hits - 1) * 5 };
}

export function search(evidence: Evidence, scope: ToolScope, rawTerms: string[], limit: number): SearchHit[] {
  const terms = rawTerms.map((t) => t.trim().toLowerCase()).filter((t) => t.length > 0);
  const { ontology } = evidence;
  const hits: SearchHit[] = [];
  for (const info of ontology.elements.values()) {
    if (!allowedElement(evidence, scope, info.iri)) continue;
    const m = bestMatch(evidence, info, terms);
    if (!m) continue;
    const hit: SearchHit = { iri: renderTerm(ontology.store, info.iri, ontology.prefixes), level: info.level ?? 1, score: m.score, matched: m.matched };
    if (info.labels[0] !== undefined) hit.label = info.labels[0];
    if (ontology.unconfirmed.has(info.iri)) hit.unconfirmed = true;
    if (m.text !== undefined) hit.text = m.text;
    hits.push(hit);
  }
  hits.sort((a, b) => b.score - a.score || a.iri.localeCompare(b.iri));
  return hits.slice(0, Math.max(1, Math.min(limit, 25)));
}
