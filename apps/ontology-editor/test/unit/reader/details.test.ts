import { describe, expect, it } from "vitest";
import { ACME, readFixture, readText } from "./helpers.ts";

const SKOS_DEF = "http://www.w3.org/2004/02/skos/core#definition";

describe("element details (FR-21)", () => {
  const graph = readFixture("acme-v2.owl.ttl");

  it(":ownedBy details: IRI, label, skos:definition, :level 1, :status :DRAFT", () => {
    const details = graph.details.get(`${ACME}ownedBy`);
    expect(details?.iri).toBe(`${ACME}ownedBy`);
    expect(details?.labels).toEqual([{ value: "owned by", language: "en" }]);
    expect(details?.annotations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ predicate: SKOS_DEF, predicateLabel: "skos:definition", value: "The team that is accountable for an element.", language: "en" }),
        expect.objectContaining({ predicate: `${ACME}level`, predicateLabel: "Level or learnability", value: "1" }),
        expect.objectContaining({ predicate: `${ACME}status`, value: ":DRAFT", valueIri: `${ACME}DRAFT` }),
      ]),
    );
  });

  it("none of :ownedBy's facts are nodes or edges", () => {
    expect(graph.nodes.some((n) => n.key === `${ACME}ownedBy`)).toBe(false);
    expect(graph.edges.some((e) => [SKOS_DEF, `${ACME}level`, `${ACME}status`].includes(e.predicate))).toBe(false);
  });

  it("a class keeps its blank-node class expressions as Turtle text", () => {
    expect(graph.details.get(`${ACME}Status`)?.undrawn).toEqual([
      "owl:equivalentClass [ a owl:Class ; owl:oneOf ( :FROM_SOURCE_ONTOLOGY :DRAFT :CONFIRMED :EXCLUDED ) ]",
    ]);
  });

  it("drawn facts are not repeated in the details", () => {
    const dashboard = graph.details.get(`${ACME}Dashboard`);
    expect(dashboard?.undrawn).toEqual([]);
    expect(graph.details.get(`${ACME}LAB`)?.undrawn).toEqual([]);
  });

  it("ontology details: IRI, labels and undrawn properties", () => {
    expect(graph.ontology.iri).toBe("http://analytical.platform.acme.org");
    expect(graph.ontology.labels).toEqual([{ value: "Ontology of the analytical platform of the ACME corporation" }]);
    expect(graph.ontology.undrawnProperties).toContain(`${ACME}ownedBy`);
  });
});

describe("element details, edge cases", () => {
  const g = readText(`@prefix : <http://x#> . @prefix owl: <http://www.w3.org/2002/07/owl#> .
    @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
    :d a owl:DatatypeProperty . :p a owl:ObjectProperty .
    :C a owl:Class .
    :i a owl:Thing ; :d 42 ; rdfs:comment "note" .
    :P a owl:Class , :C ; :p :i .`);

  it("datatype-property values are data values, rdfs:comment an annotation", () => {
    const details = g.details.get("http://x#i");
    expect(details?.dataValues).toEqual([{ predicate: "http://x#d", predicateLabel: ":d", value: "42" }]);
    expect(details?.annotations.map((a) => a.value)).toEqual(["note"]);
  });

  it("punned facts of a class node are listed as undrawn Turtle", () => {
    expect(g.details.get("http://x#P")?.undrawn).toEqual(["a :C", ":p :i"]);
  });

  it("spec 0019 FR-14: drawAs is listed like any other annotation; details otherwise unchanged", () => {
    const text = (extra: string) => `@prefix : <${ACME}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:drawAs a owl:AnnotationProperty .
:hasStep a owl:ObjectProperty ; rdfs:label "has step"@en${extra} .
:P a owl:NamedIndividual ; :hasStep :S .
:S a owl:NamedIndividual .
`;
    const plain = readText(text(""));
    const annotated = readText(text(' ; :drawAs "container"'));
    const details = annotated.details.get(`${ACME}hasStep`)!;
    expect(details.annotations).toEqual([expect.objectContaining({ predicate: `${ACME}drawAs`, value: "container" })]);
    expect({ ...details, annotations: [] }).toEqual({ ...plain.details.get(`${ACME}hasStep`)!, annotations: [] });
    expect(annotated.details.get(`${ACME}P`)).toEqual(plain.details.get(`${ACME}P`));
  });
});

