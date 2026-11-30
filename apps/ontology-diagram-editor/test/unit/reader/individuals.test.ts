import { describe, expect, it } from "vitest";
import { ACME, edgesBetween, node, readFixture, readText } from "./helpers.ts";

const ENVS = ["LAB", "DEV", "ACC", "PRD"];
const STATUS = ["FROM_SOURCE_ONTOLOGY", "DRAFT", "CONFIRMED", "EXCLUDED"];
const OWL_THING = "http://www.w3.org/2002/07/owl#Thing";

describe("individuals (FR-7), acme v2", () => {
  const graph = readFixture("acme-v2.owl.ttl");

  it("individual nodes for the platform, its environments and the :Status members", () => {
    const individuals = graph.nodes.filter((n) => n.kind === "individual").map((n) => n.key).sort();
    expect(individuals).toEqual(["AcmeAnalyticalPlatform", ...ENVS, ...STATUS].map((n) => ACME + n).sort());
  });

  it("`has part` ×4 and `part of` ×4", () => {
    for (const env of ENVS) {
      expect(edgesBetween(graph, `${ACME}AcmeAnalyticalPlatform`, ACME + env), env).toEqual([
        expect.objectContaining({ kind: "assertion", label: "has part", predicate: `${ACME}hasPart`, definedBy: `${ACME}AcmeAnalyticalPlatform` }),
      ]);
      expect(edgesBetween(graph, ACME + env, `${ACME}AcmeAnalyticalPlatform`), env).toEqual([
        expect.objectContaining({ kind: "assertion", label: "part of", definedBy: ACME + env }),
      ]);
    }
  });

  it("`exposes platform service some` edge from the platform", () => {
    expect(edgesBetween(graph, `${ACME}AcmeAnalyticalPlatform`, `${ACME}PlatformService`)).toEqual([
      expect.objectContaining({ kind: "some", label: "exposes platform service some", definedBy: `${ACME}AcmeAnalyticalPlatform` }),
    ]);
  });

  it("`a` ×4 to :Status", () => {
    for (const member of STATUS) {
      expect(edgesBetween(graph, ACME + member, `${ACME}Status`), member).toEqual([
        expect.objectContaining({ kind: "type", label: "a", definedBy: ACME + member }),
      ]);
    }
  });

  it("no edge to owl:Thing and no owl:Thing node", () => {
    expect(graph.edges.some((e) => e.target === OWL_THING)).toBe(false);
    expect(node(graph, OWL_THING)).toBeUndefined();
  });

  it("annotation values (e.g. :status :DRAFT) are not edges", () => {
    expect(graph.edges.some((e) => e.predicate === `${ACME}status`)).toBe(false);
  });
});

describe("individuals (FR-7), edge cases", () => {
  const PREFIXES = `@prefix : <http://x#> . @prefix owl: <http://www.w3.org/2002/07/owl#> .
    @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .`;

  it("an IRI typed only owl:NamedIndividual is an individual", () => {
    const g = readText(`${PREFIXES} :i a owl:NamedIndividual .`);
    expect(node(g, "http://x#i")?.kind).toBe("individual");
  });

  it("an IRI that is both a class and an individual is drawn as a class node", () => {
    const g = readText(`${PREFIXES} :C a owl:Class . :P a owl:Class , owl:NamedIndividual , :C .`);
    expect(node(g, "http://x#P")?.kind).toBe("class");
    expect(g.edges.filter((e) => e.source === "http://x#P")).toEqual([]);
  });

  it("an `a` edge to an undeclared class makes it an external node", () => {
    const g = readText(`${PREFIXES} :i a <http://other.org/Kind> .`);
    expect(node(g, "http://x#i")?.kind).toBe("individual");
    expect(node(g, "http://other.org/Kind")?.kind).toBe("external");
  });

  it("an assertion to an undeclared IRI draws an external node; literals are never edges", () => {
    const g = readText(`${PREFIXES} :p a owl:ObjectProperty . :i a owl:Thing ; :p :elsewhere ; rdfs:comment "x" .`);
    expect(edgesBetween(g, "http://x#i", "http://x#elsewhere")).toHaveLength(1);
    expect(node(g, "http://x#elsewhere")?.kind).toBe("external");
    expect(g.edges).toHaveLength(1);
  });

  it("properties and the ontology are never individuals", () => {
    const g = readText(`${PREFIXES} <http://x> a owl:Ontology . :p a owl:ObjectProperty , owl:Thing .`);
    expect(g.nodes).toEqual([]);
  });
});
