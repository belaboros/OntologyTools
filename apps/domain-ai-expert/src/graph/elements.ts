// The element index: for each named subject its labels, status, level and the line where it is defined.
// The status and level annotations are found by local name (`status`, `level`) in the file's default
// namespace, or in any namespace when the file has none (plan 0008, risks).
import type { TripleStore } from "./store.ts";
import { isIri, isLiteral, literalParts, localName, RDFS, type Triple } from "./vocab.ts";

export interface ElementInfo {
  iri: string;
  labels: string[];
  status?: string;
  level?: number;
  line?: number;
}

export interface AnnotationIris {
  status?: string;
  level?: string;
}

export function annotationIris(triples: readonly Triple[], prefixes: Record<string, string>): AnnotationIris {
  const ns = prefixes[""];
  const found: AnnotationIris = {};
  for (const [, p] of triples) {
    if (ns !== undefined && !p.startsWith(ns)) continue;
    const name = localName(p);
    if (name === "status" && !found.status) found.status = p;
    if (name === "level" && !found.level) found.level = p;
  }
  return found;
}

function sourceForms(iri: string, prefixes: Record<string, string>): string[] {
  const forms = [`<${iri}>`];
  for (const [prefix, ns] of Object.entries(prefixes)) if (iri.startsWith(ns)) forms.push(`${prefix}:${iri.slice(ns.length)}`);
  return forms;
}

/** 1-based line where the element starts a statement, or undefined. */
export function definitionLine(lines: readonly string[], iri: string, prefixes: Record<string, string>): number | undefined {
  const forms = sourceForms(iri, prefixes);
  const starts = (line: string, form: string): boolean => line.startsWith(form) && (line.length === form.length || /\s/.test(line.charAt(form.length)));
  const index = lines.findIndex((line) => forms.some((form) => starts(line, form)));
  return index >= 0 ? index + 1 : undefined;
}

function integerValue(term: string): number | undefined {
  if (!isLiteral(term)) return undefined;
  const value = Number.parseInt(literalParts(term).text, 10);
  return Number.isFinite(value) ? value : undefined;
}

function infoFor(store: TripleStore, iri: string, annotations: AnnotationIris): ElementInfo {
  const labels = store.match(iri, RDFS.label).filter((t) => isLiteral(t[2])).map((t) => literalParts(t[2]).text);
  const info: ElementInfo = { iri, labels };
  const statusTerm = annotations.status ? store.object(iri, annotations.status) : undefined;
  if (statusTerm !== undefined) info.status = isLiteral(statusTerm) ? literalParts(statusTerm).text : localName(statusTerm);
  const levelTerm = annotations.level ? store.object(iri, annotations.level) : undefined;
  const level = levelTerm === undefined ? undefined : integerValue(levelTerm);
  if (level !== undefined) info.level = level;
  return info;
}

export function buildElements(store: TripleStore, text: string, prefixes: Record<string, string>, annotations: AnnotationIris): Map<string, ElementInfo> {
  const lines = text.split("\n");
  const elements = new Map<string, ElementInfo>();
  for (const [s] of store.all()) {
    if (!isIri(s) || elements.has(s)) continue;
    const info = infoFor(store, s, annotations);
    const line = definitionLine(lines, s, prefixes);
    if (line !== undefined) info.line = line;
    elements.set(s, info);
  }
  return elements;
}
