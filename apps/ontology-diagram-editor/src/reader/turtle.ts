// Compact Turtle text for terms and blank-node expressions, for the details panel (FR-6, FR-21).
import type { Literal as N3Literal, Term } from "n3";
import type { Build } from "./build.ts";
import { isBlank, termId } from "./triples.ts";
import { V } from "./vocab.ts";

export function iriText(build: Build, iri: string): string {
  if (iri === V.type) return "a";
  const name = build.namer.prefixed(iri);
  return name === iri ? `<${iri}>` : name;
}

function literalText(build: Build, literal: N3Literal): string {
  const body = `"${literal.value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
  if (literal.language) return `${body}@${literal.language}`;
  const datatype = literal.datatype?.value;
  if (!datatype || datatype.endsWith("#string")) return body;
  return `${body}^^${iriText(build, datatype)}`;
}

export function termText(build: Build, term: Term, seen: Set<string> = new Set()): string {
  if (term.termType === "Literal") return literalText(build, term as N3Literal);
  if (!isBlank(term)) return iriText(build, term.value);
  const id = termId(term);
  if (seen.has(id)) return "[]";
  seen.add(id);
  if (build.index.objects(id, V.first).length) {
    const items = build.index.list(term, V.first, V.rest);
    return `( ${items.map((t) => termText(build, t, seen)).join(" ")} )`;
  }
  const parts = build.index.about(id).map((q) => `${iriText(build, q.predicate.value)} ${termText(build, q.object as Term, seen)}`);
  return parts.length ? `[ ${parts.join(" ; ")} ]` : "[]";
}
