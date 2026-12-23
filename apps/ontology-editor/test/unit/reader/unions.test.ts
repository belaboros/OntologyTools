// Spec 0016: a union of named classes as domain or range is drawn as one property edge per member.
import { describe, expect, it } from "vitest";
import { visibleGraph, type Level } from "../../../src/model/index.ts";
import { node, readFixture, readText } from "./helpers.ts";

const X = "http://x#";
const PREFIXES = `@prefix : <${X}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:A a owl:Class . :B a owl:Class . :C a owl:Class . :D a owl:Class .
`;

/** Reads :p with the given domain and range (and more triples), and returns its arrows and the not-drawn list. */
function readP(facts: string, more = "") {
  const graph = readText(`${PREFIXES}:p a owl:ObjectProperty ; ${facts} .\n${more}`);
  const arrows = graph.edges.filter((e) => e.kind === "property").map((e) => `${e.source.slice(X.length)} ${e.target.slice(X.length)}`);
  return { graph, arrows: arrows.sort(), undrawn: graph.ontology.undrawnProperties };
}

const drawn = (arrows: string[]) => ({ arrows, undrawn: [] });
const NOT_DRAWN = { arrows: [], undrawn: [`${X}p`] };

describe("union domains and ranges (spec 0016)", () => {
  it.each(["a owl:Class ; ", "a rdfs:Class ; ", ""])("AC-1: union range, with and without a owl:Class (%j)", (type) => {
    expect(readP(`rdfs:domain :A ; rdfs:range [ ${type}owl:unionOf ( :B :C ) ]`)).toMatchObject(drawn(["A B", "A C"]));
  });

  it("AC-2: union domain; unions on both sides give one arrow per pair", () => {
    expect(readP("rdfs:domain [ owl:unionOf ( :A :B ) ] ; rdfs:range :C")).toMatchObject(drawn(["A C", "B C"]));
    expect(readP("rdfs:domain [ owl:unionOf ( :A :B ) ] ; rdfs:range [ owl:unionOf ( :C :D ) ]")).toMatchObject(drawn(["A C", "A D", "B C", "B D"]));
  });

  it("AC-4: created by at levels 1 to 4", () => {
    const graph = readFixture("union.owl.ttl");
    const createdBy = (level: Level) =>
      visibleGraph(graph, level)
        .edges.filter((e) => e.kind === "property")
        .map((e) => [e.source, e.label, e.target].map((s) => s.replace("http://example.org/union#", "")).join(" → "))
        .sort();
    const team = "PlatformResource → created by → ProductTeam";
    const engineer = "PlatformResource → created by → Engineer";
    expect(createdBy(1)).toEqual([team]);
    expect(createdBy(2)).toEqual([team]);
    expect(createdBy(3)).toEqual([engineer, team]);
    expect(createdBy(4)).toEqual([engineer, team]);
  });

  it.each([
    ["unnamed member", "rdfs:domain :A ; rdfs:range [ owl:unionOf ( :B [ owl:intersectionOf ( :C :D ) ] ) ]"],
    ["intersection", "rdfs:domain :A ; rdfs:range [ a owl:Class ; owl:intersectionOf ( :B :C ) ]"],
    ["missing domain", "rdfs:range [ owl:unionOf ( :B :C ) ]"],
    ["missing range", "rdfs:domain [ owl:unionOf ( :B :C ) ]"],
    ["a drawable value next to one that is not", "rdfs:domain :A ; rdfs:range :B , [ owl:intersectionOf ( :C :D ) ]"],
  ])("AC-5: %s → not drawn, listed", (_name, facts) => {
    expect(readP(facts)).toMatchObject(NOT_DRAWN);
  });

  it("AC-6: a property drawn through a union is not listed", () => {
    expect(readFixture("union.owl.ttl").ontology.undrawnProperties).toEqual(["http://example.org/union#creates"]);
  });
});

describe("edge cases of unions (spec 0016)", () => {
  it.each([
    ["the same class twice in a union", "rdfs:domain :A ; rdfs:range [ owl:unionOf ( :B :B ) ]", ["A B"]],
    ["a class as named range and as member", "rdfs:domain :A ; rdfs:range :B , [ owl:unionOf ( :B :C ) ]", ["A B", "A C"]],
    ["a named range and a union", "rdfs:domain :A ; rdfs:range :D , [ owl:unionOf ( :B :C ) ]", ["A B", "A C", "A D"]],
    ["a class on both sides", "rdfs:domain :A ; rdfs:range [ owl:unionOf ( :A :B ) ]", ["A A", "A B"]],
    ["a union with a comment", 'rdfs:domain :A ; rdfs:range [ owl:unionOf ( :B :C ) ; rdfs:comment "either" ]', ["A B", "A C"]],
  ])("%s", (_name, facts, arrows) => {
    expect(readP(facts)).toMatchObject(drawn(arrows));
  });

  it("an undeclared member is an external node", () => {
    const { graph, arrows } = readP("rdfs:domain :A ; rdfs:range [ owl:unionOf ( :B :Elsewhere ) ]");
    expect(arrows).toEqual(["A B", "A Elsewhere"]);
    expect(node(graph, `${X}Elsewhere`)?.kind).toBe("external");
  });

  it.each([
    ["a nested union", "[ owl:unionOf ( :B [ owl:unionOf ( :C :D ) ] ) ]", ""],
    ["an empty list", "[ owl:unionOf () ]", ""],
    ["a literal member", '[ owl:unionOf ( :B "C" ) ]', ""],
    ["a list that is a literal", '[ owl:unionOf "B" ]', ""],
    ["a list without an end", "[ owl:unionOf _:l ]", "_:l rdf:first :B ."],
    ["a cell without a member", "[ owl:unionOf _:l ]", "_:l rdf:first :B ; rdf:rest _:m . _:m rdf:rest rdf:nil ."],
    ["a cell with two members", "[ owl:unionOf _:l ]", "_:l rdf:first :B , :C ; rdf:rest rdf:nil ."],
    ["a list that branches", "[ owl:unionOf _:l ]", "_:l rdf:first :B ; rdf:rest rdf:nil , _:m . _:m rdf:first :C ; rdf:rest rdf:nil ."],
    ["a looping list", "[ owl:unionOf _:l ]", "_:l rdf:first :B ; rdf:rest _:m . _:m rdf:first :C ; rdf:rest _:l ."],
    ["two unions in one expression", "[ owl:unionOf ( :B :C ) , ( :C :D ) ]", ""],
    ["a union with another constructor", "[ owl:unionOf ( :B :C ) ; owl:complementOf :D ]", ""],
    ["a union that is also a restriction", "[ a owl:Restriction ; owl:unionOf ( :B :C ) ]", ""],
    ["a union of data ranges", "[ a rdfs:Datatype ; owl:unionOf ( :B :C ) ]", ""],
  ])("%s is not drawn, and the file still opens", (_name, range, more) => {
    expect(readP(`rdfs:domain :A ; rdfs:range ${range}`, more)).toMatchObject(NOT_DRAWN);
  });
});
