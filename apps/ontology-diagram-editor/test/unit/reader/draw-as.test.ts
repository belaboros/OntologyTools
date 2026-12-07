// Spec 0019 FR-14: the old annotation `drawAs` has no effect on the diagram.
import { describe, expect, it } from "vitest";
import { levelLayout } from "../../../src/codec/index.ts";
import { visibleGraph, type Level } from "../../../src/model/index.ts";
import { ORTHOGONAL } from "../../support/guide.ts";
import { readText } from "./helpers.ts";

const X = "http://example.org/x#";
const ontology = (hint: string) => `@prefix : <${X}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:level a owl:AnnotationProperty . :drawAs a owl:AnnotationProperty .
:C a owl:Class ; :level 1 ${hint && '; :drawAs "container"'} .
:D a owl:Class ; :level 1 ; rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :C ${hint && '; :drawAs "container"'} ] .
:p a owl:ObjectProperty ; rdfs:domain :C ; rdfs:range :D ; :level 2 ${hint && '; :drawAs "container-and-domain"'} .
:x a owl:NamedIndividual , :C ; :p :y ; :level 1 .
:y a owl:NamedIndividual , :D ; :level 3 .
`;

describe("drawAs (spec 0019 FR-14)", () => {
  it("AC-14 no effect on any level; listed as an annotation", async () => {
    const marked = readText(ontology("yes"));
    const plain = readText(ontology(""));
    expect(marked.edges).toEqual(plain.edges);
    expect(marked.edges.some((e) => e.kind === "some")).toBe(true);
    for (const level of [1, 2, 3, 4] as Level[]) {
      const { layout } = await levelLayout(marked, level, {}, { guide: ORTHOGONAL, measure: (t) => t.length * 7 });
      expect(layout.frames).toBeUndefined();
      expect(Object.keys(layout.edges).sort()).toEqual(visibleGraph(plain, level).edges.map((e) => e.key).sort());
    }
    expect(marked.details.get(`${X}C`)?.annotations).toContainEqual(expect.objectContaining({ predicate: `${X}drawAs`, value: "container" }));
    expect(marked.details.get(`${X}D`)?.undrawn).toEqual([]);
  });
});
