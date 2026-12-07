// owl:someValuesFrom / owl:allValuesFrom restrictions with a named property and a named filler
// become `<property label> some|only` edges (FR-6). Every other restriction or blank-node class
// expression stays undrawn and is shown in the details of the element it belongs to, except
// hasValue edge candidates (spec 0004), which has-value.ts records and may draw. The old display hint
// `drawAs` on a some/only restriction has no effect, but does not keep it undrawn (spec 0019 FR-14).
import type { Term } from "n3";
import { addEdge, type Build } from "./build.ts";
import { handleHasValue } from "./has-value.ts";
import { localName } from "./levels.ts";
import { isBlank, isIri, termId } from "./triples.ts";
import { termText } from "./turtle.ts";
import { V } from "./vocab.ts";

const QUANTIFIERS = [
  { predicate: V.someValuesFrom, kind: "some", word: "some" },
  { predicate: V.allValuesFrom, kind: "only", word: "only" },
] as const;

export function noteUndrawn(build: Build, subject: string, text: string): void {
  const list = build.undrawn.get(subject) ?? [];
  list.push(text);
  build.undrawn.set(subject, list);
}

/** Draws the restriction as an edge from `subject` if it is drawable; returns whether it was. */
function drawRestriction(build: Build, subject: string, restriction: Term): boolean {
  const id = termId(restriction);
  const about = build.index.about(id);
  const allowed = new Set<string>([V.type, V.onProperty, V.someValuesFrom, V.allValuesFrom]);
  if (about.some((q) => !allowed.has(q.predicate.value) && localName(q.predicate.value) !== "drawAs")) return false;
  const property = build.index.objects(id, V.onProperty);
  const fillers = QUANTIFIERS.flatMap((q) => build.index.objects(id, q.predicate).map((filler) => ({ q, filler })));
  if (property.length !== 1 || !isIri(property[0]!) || fillers.length !== 1) return false;
  const { q, filler } = fillers[0]!;
  if (!isIri(filler)) return false;
  const predicate = property[0]!.value;
  addEdge(build, {
    kind: q.kind,
    source: subject,
    predicate,
    target: filler.value,
    label: `${build.namer.label(predicate)} ${q.word}`,
    definedBy: subject,
  });
  return true;
}

/** Handles a blank-node class expression attached to `subject` (via subClassOf or rdf:type). */
export function handleClassExpression(build: Build, subject: string, expression: Term): void {
  if (!isBlank(expression)) return;
  const isRestriction = build.index.namedTypes(termId(expression), V.type).includes(V.Restriction);
  if (isRestriction && (drawRestriction(build, subject, expression) || handleHasValue(build, subject, expression))) return;
  noteUndrawn(build, subject, termText(build, expression));
}

export function addClassRestrictions(build: Build): void {
  for (const iri of build.classes) {
    for (const parent of build.index.objects(iri, V.subClassOf)) handleClassExpression(build, iri, parent);
  }
}
