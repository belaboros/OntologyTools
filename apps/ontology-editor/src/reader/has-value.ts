// owl:hasValue restrictions (spec 0004). A candidate has exactly one owl:onProperty, a named object
// property, and exactly one owl:hasValue, a named IRI, and no other owl: predicate (FR-1). Every
// candidate is recorded for the details panel; a candidate with a level value on the restriction
// itself (spec 0002 FR-1 rules) is drawn as a `<property label> value` edge (FR-2 - FR-4). Two
// restrictions with the same subject, property and value give one edge with the lower level.
import type { Literal as N3Literal, Term } from "n3";
import { clampLevel, DEFAULT_LEVEL, edgeKey, type Level, type ValueRestriction } from "../model/index.ts";
import type { Build } from "./build.ts";
import { integerValue, localName } from "./levels.ts";
import { isIri, termId } from "./triples.ts";
import { OWL, V } from "./vocab.ts";

const ALLOWED_OWL = new Set<string>([V.onProperty, V.hasValue]);

export interface HasValueParts {
  property: string;
  value: string;
}

/** The property and value of a hasValue edge candidate, or undefined for any other term (FR-1). */
export function hasValueCandidate(build: Build, restriction: Term): HasValueParts | undefined {
  const id = termId(restriction);
  if (!build.index.namedTypes(id, V.type).includes(V.Restriction)) return undefined;
  const about = build.index.about(id);
  if (about.some((q) => q.predicate.value.startsWith(OWL) && !ALLOWED_OWL.has(q.predicate.value))) return undefined;
  const properties = build.index.objects(id, V.onProperty);
  const values = build.index.objects(id, V.hasValue);
  if (properties.length !== 1 || values.length !== 1) return undefined;
  const [property, value] = [properties[0]!, values[0]!];
  if (!isIri(property) || !build.objectProperties.has(property.value) || !isIri(value)) return undefined;
  return { property: property.value, value: value.value };
}

/** Level of one level value: an integer is clamped to 1-4, anything else counts as 4 (FR-2). */
function levelOfValue(object: Term): Level {
  const value = object.termType === "Literal" ? integerValue(object as N3Literal) : undefined;
  return value === undefined ? DEFAULT_LEVEL : clampLevel(value);
}

/** The restriction's own level, lowest of its level values; undefined when it has none (FR-2). */
export function restrictionLevel(build: Build, restriction: Term): Level | undefined {
  let lowest: Level | undefined;
  for (const quad of build.index.about(termId(restriction))) {
    if (localName(quad.predicate.value) !== "level") continue;
    const level = levelOfValue(quad.object as Term);
    if (lowest === undefined || level < lowest) lowest = level;
  }
  return lowest;
}

const minLevel = (a: Level | undefined, b: Level | undefined): Level | undefined =>
  a === undefined ? b : b === undefined ? a : (Math.min(a, b) as Level);

function recordRestriction(build: Build, subject: string, parts: HasValueParts, level: Level | undefined): void {
  const list = build.valueRestrictions.get(subject) ?? [];
  const same = list.find((r) => r.property === parts.property && r.value === parts.value);
  if (same) {
    const merged = minLevel(same.level, level);
    if (merged !== undefined) same.level = merged;
    return;
  }
  const entry: ValueRestriction = {
    property: parts.property,
    propertyLabel: build.namer.label(parts.property),
    value: parts.value,
    valueLabel: build.namer.label(parts.value),
  };
  if (level !== undefined) entry.level = level;
  list.push(entry);
  build.valueRestrictions.set(subject, list);
}

function addValueEdge(build: Build, subject: string, parts: HasValueParts, level: Level): void {
  const key = edgeKey("value", subject, parts.property, parts.value);
  const existing = build.edges.get(key);
  const restrictionLevel = minLevel(existing?.restrictionLevel, level)!;
  build.edges.set(key, {
    key,
    kind: "value",
    source: subject,
    predicate: parts.property,
    target: parts.value,
    label: `${build.namer.label(parts.property)} value`,
    definedBy: subject,
    restrictionLevel,
  });
}

/** Records a candidate and, when marked, adds or min-merges its value edge. False for a non-candidate. */
export function handleHasValue(build: Build, subject: string, restriction: Term): boolean {
  const parts = hasValueCandidate(build, restriction);
  if (!parts) return false;
  const level = restrictionLevel(build, restriction);
  recordRestriction(build, subject, parts, level);
  if (level !== undefined) addValueEdge(build, subject, parts, level);
  return true;
}
