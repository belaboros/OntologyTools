// Resolves the element a tool call names: a prefixed name or <IRI> in the notation, or, leniently, an
// exact label or local name.
import { localName, parseTerm } from "../graph/index.ts";
import type { Evidence } from "./context.ts";

export function resolveElement(evidence: Evidence, text: string): string | undefined {
  const { ontology, reasoning } = evidence;
  const parsed = parseTerm(text.trim(), ontology.prefixes);
  if (parsed?.kind === "iri" && (ontology.elements.has(parsed.iri) || reasoning.store.match(parsed.iri).length > 0)) return parsed.iri;
  const wanted = text.trim().replace(/^:/, "").toLowerCase();
  for (const info of ontology.elements.values()) {
    if (localName(info.iri).toLowerCase() === wanted || info.labels.some((l) => l.toLowerCase() === wanted)) return info.iri;
  }
  return undefined;
}

export function requireElement(evidence: Evidence, text: string): string {
  const iri = resolveElement(evidence, text);
  if (iri === undefined) throw new Error(`no element ${text} in the ontology; use search to find the right name`);
  return iri;
}
