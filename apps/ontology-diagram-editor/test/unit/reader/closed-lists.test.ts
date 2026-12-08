// Spec 0021 FR-9: the closed list (owl:oneOf) of a class gives the first order of a grid's columns and rows.
import { describe, expect, it } from "vitest";
import { ACME, readFixture, readText } from "./helpers.ts";

const N = "http://e.org#";
const PRE = `@prefix : <${N}> . @prefix owl: <http://www.w3.org/2002/07/owl#> .\n`;
const listOf = (text: string, name = "C") => readText(PRE + text).closedLists.get(N + name);

describe("closed lists of classes (AC-9)", () => {
  it("stated directly, in the order of the list", () => {
    expect(listOf(":C a owl:Class ; owl:oneOf ( :c2 :c1 :c3 ) .")).toEqual([`${N}c2`, `${N}c1`, `${N}c3`]);
  });

  it("stated through owl:equivalentClass", () => {
    expect(listOf(":C a owl:Class ; owl:equivalentClass [ a owl:Class ; owl:oneOf ( :c2 :c1 ) ] .")).toEqual([`${N}c2`, `${N}c1`]);
  });

  it("the direct list wins; literals, blank nodes and repeated members are left out", () => {
    expect(listOf(':C a owl:Class ; owl:oneOf ( :b "x" [] :a :b ) ; owl:equivalentClass [ owl:oneOf ( :a :b ) ] .')).toEqual([`${N}b`, `${N}a`]);
  });

  it("a class without a list, or with an empty one, has none; so has a blank node", () => {
    const graph = readText(`${PRE}:C a owl:Class . :D a owl:Class ; owl:oneOf () . [] a owl:Class ; owl:oneOf ( :x ) .`);
    expect([...graph.closedLists]).toEqual([]);
  });

  it("the list of a superclass is not the list of the class", () => {
    expect(listOf(":C a owl:Class . :C <http://www.w3.org/2000/01/rdf-schema#subClassOf> [ owl:oneOf ( :x ) ] .")).toBeUndefined();
  });

  it("acme v5: the statuses", () => {
    expect(readFixture("acme-v5.owl.ttl").closedLists.get(`${ACME}Status`)).toEqual(["FROM_SOURCE_ONTOLOGY", "DRAFT", "CONFIRMED", "EXCLUDED"].map((k) => ACME + k));
  });
});
