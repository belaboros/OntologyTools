// Element levels (spec 0002 FR-1): the integer value of any property whose IRI local name is
// `level`, in any namespace, clamped to 1-4; with several values the lowest counts; elements
// without a valid value have level 4. Nodes get their level, and edges defined by an object
// property (property, some, only, assertion) get that property's level if it has one (FR-4).
// A value edge (spec 0004 FR-6) gets max(property level or 1, the restriction's own level).
import type { Literal as N3Literal } from "n3";
import { clampLevel, DEFAULT_LEVEL, type DiagramEdge, type EdgeKind, type Level } from "../model/index.ts";
import type { Build } from "./build.ts";
import { isIri, termId } from "./triples.ts";

const XSD = "http://www.w3.org/2001/XMLSchema#";
const INTEGER_TYPES = new Set(
  [
    "integer", "int", "long", "short", "byte",
    "nonNegativeInteger", "positiveInteger", "nonPositiveInteger", "negativeInteger",
    "unsignedLong", "unsignedInt", "unsignedShort", "unsignedByte",
    // A plain literal such as "3" is typed xsd:string in RDF 1.1; the plan counts plain literals.
    // Language-tagged literals ("3"@en, rdf:langString) are not plain and are ignored (review T26).
    "string",
  ].map((t) => XSD + t),
);
const INTEGER = /^[+-]?\d+$/;

/** Kinds of edge whose `predicate` is the object property that defines them. */
const PROPERTY_EDGE_KINDS: ReadonlySet<EdgeKind> = new Set(["property", "some", "only", "assertion"]);

export function localName(iri: string): string {
  return iri.slice(Math.max(iri.lastIndexOf("#"), iri.lastIndexOf("/")) + 1);
}

/** An integer level value, or undefined when the literal is not an integer (FR-1). */
export function integerValue(literal: N3Literal): number | undefined {
  const datatype = literal.datatype.value;
  if (!INTEGER_TYPES.has(datatype)) return undefined;
  const text = literal.value.trim();
  return INTEGER.test(text) ? Number(text) : undefined;
}

/** Effective level of every named subject with at least one valid level value. */
export function collectLevels(build: Build): Map<string, Level> {
  const levels = new Map<string, Level>();
  for (const quad of build.index.quads) {
    if (!isIri(quad.subject) || localName(quad.predicate.value) !== "level") continue;
    if (quad.object.termType !== "Literal") continue;
    const value = integerValue(quad.object as N3Literal);
    if (value === undefined) continue;
    const subject = termId(quad.subject);
    const level = clampLevel(value);
    const previous = levels.get(subject);
    if (previous === undefined || level < previous) levels.set(subject, level);
  }
  return levels;
}

/** Sets the level of every node and of every edge with a defining property that has a level. */
export function applyLevels(build: Build, levels: ReadonlyMap<string, Level>): void {
  for (const [key, node] of build.nodes) build.nodes.set(key, { ...node, level: levels.get(key) ?? DEFAULT_LEVEL });
  for (const [key, edge] of build.edges) {
    const level = edgeLevel(edge, levels);
    if (level !== undefined) build.edges.set(key, { ...edge, level });
  }
}

function edgeLevel(edge: DiagramEdge, levels: ReadonlyMap<string, Level>): Level | undefined {
  if (edge.kind === "value") return Math.max(levels.get(edge.predicate) ?? 1, edge.restrictionLevel ?? DEFAULT_LEVEL) as Level;
  return PROPERTY_EDGE_KINDS.has(edge.kind) ? levels.get(edge.predicate) : undefined;
}
