import { describe, expect, it } from "vitest";
import { isUnconfirmed, levelOf, parseOntology, type Ontology } from "../../../src/graph/index.ts";
import { fixture } from "../../support/fixtures.ts";

const S = "http://example.org/status#";
const P = "http://example.org/plain#";

function load(name: string): Ontology {
  const result = parseOntology(fixture(name));
  if (!result.ok) throw new Error(result.error.message);
  return result.ontology;
}

describe("status filter (FR-12, AC-11 graph part)", () => {
  const o = load("status.ttl");
  const mentions = (term: string) => o.store.all().filter((t) => t.includes(term));

  it("drops an EXCLUDED element and every triple that mentions it", () => {
    expect(o.excluded.has(`${S}LegacyPipeline`)).toBe(true);
    expect(mentions(`${S}LegacyPipeline`)).toEqual([]);
    expect(o.elements.has(`${S}LegacyPipeline`)).toBe(false);
  });

  it("drops blank nodes whose description mentions an EXCLUDED element, and the triples pointing to them", () => {
    const blanks = o.store.all().filter((t) => t[0].startsWith("_:") || t[2].startsWith("_:"));
    expect(blanks).toEqual([]);
    expect(o.store.all().some((t) => t[0] === `${S}BatchPipeline` && t[2] === `${S}Pipeline`)).toBe(true);
  });

  it("keeps other triples of an individual typed with an EXCLUDED class", () => {
    expect(o.store.all().some((t) => t[0] === `${S}nightly` && t[2] === `${S}BatchPipeline`)).toBe(true);
  });

  it("marks DRAFT and FROM_SOURCE_ONTOLOGY elements unconfirmed, CONFIRMED ones not", () => {
    expect(isUnconfirmed(o, `${S}StreamingPipeline`)).toBe(true);
    expect(isUnconfirmed(o, `${S}ImportedThing`)).toBe(true);
    expect(isUnconfirmed(o, `${S}Pipeline`)).toBe(false);
  });

  it("gives levels, unlevelled elements count as level 1", () => {
    expect(levelOf(o, `${S}StreamingPipeline`)).toBe(2);
    expect(levelOf(o, `${S}BatchPipeline`)).toBe(3);
    expect(levelOf(o, `${S}feeds`)).toBe(1);
    expect(levelOf(o, "http://www.w3.org/2002/07/owl#Class")).toBe(1);
  });
});

describe("a file without status annotations (FR-12)", () => {
  const o = load("no-annotations.ttl");
  it("treats every element as confirmed and level 1", () => {
    for (const iri of o.elements.keys()) {
      expect(isUnconfirmed(o, iri)).toBe(false);
      expect(levelOf(o, iri)).toBe(1);
    }
    expect(o.elements.has(`${P}StreamingPipeline`)).toBe(true);
    expect(o.excluded.size).toBe(0);
  });
});
