// The display hint `drawAs` (spec 0006, plan 0006 "Rules made precise"): any property whose IRI
// local name is `drawAs`, with a plain string literal value (xsd:string, no language tag) that is
// exactly `container` or `container-and-domain`. It marks frame-link candidates (`frameLink`) on
// assertion, property and type edges here, and on some/only edges in restrictions.ts. The reader
// decides no frames; visibleGraph does (ADR-0008).
import type { Literal as N3Literal } from "n3";
import type { DiagramEdge } from "../model/index.ts";
import type { Build } from "./build.ts";
import { localName } from "./levels.ts";

export type DrawAs = "container" | "container-and-domain";

const XSD_STRING = "http://www.w3.org/2001/XMLSchema#string";

/** Local name of the annotation; a predicate is a drawAs annotation when its local name is this. */
export const DRAW_AS = "drawAs";

export const isDrawAsPredicate = (iri: string): boolean => localName(iri) === DRAW_AS;

function validValue(object: N3Literal): DrawAs | undefined {
  if (object.termType !== "Literal" || object.language || object.datatype.value !== XSD_STRING) return undefined;
  return object.value === "container" || object.value === "container-and-domain" ? object.value : undefined;
}

/** The valid drawAs values stated on `subject` (an IRI or a blank-node id). */
export function drawAsValues(build: Build, subject: string): Set<DrawAs> {
  const values = new Set<DrawAs>();
  for (const q of build.index.about(subject)) {
    if (!isDrawAsPredicate(q.predicate.value)) continue;
    const value = validValue(q.object as N3Literal);
    if (value) values.add(value);
  }
  return values;
}

/** An object property's drawAs value; `container-and-domain` wins over `container`. */
function propertyDrawAs(build: Build, property: string): DrawAs | undefined {
  if (!build.objectProperties.has(property)) return undefined;
  const values = drawAsValues(build, property);
  if (values.has("container-and-domain")) return "container-and-domain";
  return values.has("container") ? "container" : undefined;
}

const classIsContainer = (build: Build, iri: string): boolean =>
  build.classes.has(iri) && drawAsValues(build, iri).has("container");

/** Whether `edge` is a frame-link candidate by FR-1 (assertion), FR-2 (property) or FR-4 (type). */
function isCandidate(build: Build, edge: DiagramEdge): boolean {
  switch (edge.kind) {
    case "assertion":
      return build.individuals.has(edge.source) && build.individuals.has(edge.target) && propertyDrawAs(build, edge.predicate) !== undefined;
    case "property":
      return propertyDrawAs(build, edge.predicate) === "container-and-domain";
    case "type":
      return classIsContainer(build, edge.target);
    default:
      return false;
  }
}

/** Sets `frameLink` on the assertion, property and type edges that drawAs marks. Runs after all edges exist. */
export function markFrameLinks(build: Build): void {
  for (const [key, edge] of build.edges) {
    if (isCandidate(build, edge)) build.edges.set(key, { ...edge, frameLink: true });
  }
}
