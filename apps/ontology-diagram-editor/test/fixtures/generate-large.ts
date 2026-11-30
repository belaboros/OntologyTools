// Generator for the 200-element fixture (AC-10): a synthetic ontology with classes in a subclass
// tree, object properties between them, some/only restrictions and typed individuals with
// assertions. Deterministic, so every run gets the same text. Every element has a `:level` 1-4
// (spec 0002): element i gets level (i % 4) + 1, so level 1 holds about a quarter of each kind.

export interface LargeOntology {
  text: string;
  /** Number of drawn elements (nodes + edges) the reader is expected to find. */
  elements: number;
}

/** The `:level` the generator gives to the i-th class, property or individual. */
export const levelOf = (i: number): number => (i % 4) + 1;

export function largeOntology(): LargeOntology {
  const lines = [
    "@prefix : <http://example.org/large#> .",
    "@prefix owl: <http://www.w3.org/2002/07/owl#> .",
    "@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .",
    "",
    ":level a owl:AnnotationProperty .",
  ];
  const classes = 60;
  for (let i = 0; i < classes; i++) {
    const parent = i === 0 ? "" : ` ;\n    rdfs:subClassOf :C${Math.floor((i - 1) / 3)}`;
    lines.push(`:C${i} a owl:Class ;\n    rdfs:label "Class number ${i}"@en ;\n    :level ${levelOf(i)}${parent} .`);
  }
  // 59 subclass edges so far.
  const properties = 20;
  for (let p = 0; p < properties; p++) {
    lines.push(`:p${p} a owl:ObjectProperty ; rdfs:label "relates ${p}"@en ; :level ${levelOf(p)} ; rdfs:domain :C${(p * 7) % classes} ; rdfs:range :C${(p * 11 + 5) % classes} .`);
  }
  const restrictions = 10;
  for (let r = 0; r < restrictions; r++) {
    const quantifier = r % 2 === 0 ? "owl:someValuesFrom" : "owl:allValuesFrom";
    lines.push(`:C${(r * 5 + 2) % classes} rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p${r} ; ${quantifier} :C${(r * 13 + 1) % classes} ] .`);
  }
  const individuals = 20;
  for (let i = 0; i < individuals; i++) {
    const assertion = i > 0 ? ` ;\n    :p${i % properties} :I${i - 1}` : "";
    lines.push(`:I${i} a owl:NamedIndividual , :C${(i * 3) % classes} ;\n    rdfs:label "Individual ${i}" ;\n    :level ${levelOf(i)}${assertion} .`);
  }
  // nodes: 60 classes + 20 individuals = 80; edges: 59 subclass + 20 property + 10 restriction + 20 type + 19 assertion = 128
  return { text: lines.join("\n") + "\n", elements: classes + individuals + (classes - 1) + properties + restrictions + individuals + (individuals - 1) };
}
