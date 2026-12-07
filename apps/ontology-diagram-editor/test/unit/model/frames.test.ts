// Spec 0006 FR-5 (one parent, no cycles), FR-7 (levels): AC-5, AC-7. The reader-based cases
// (AC-1 - AC-4) are in the second half of this file.
import { describe, expect, it } from "vitest";
import {
  ancestorsOf,
  descendantsOf,
  frameOf,
  visibleGraph,
  type DiagramEdge,
  type DiagramGraph,
  type DiagramNode,
  type EdgeKind,
  type Level,
} from "../../../src/model/index.ts";
import { readFixture, readText } from "../reader/helpers.ts";

const node = (key: string, level: Level = 1): DiagramNode => ({ key, kind: "individual", label: key, iri: key, level });

function link(source: string, target: string, opts: { level?: Level; frame?: boolean; kind?: EdgeKind } = {}): DiagramEdge {
  const kind = opts.kind ?? "assertion";
  const e: DiagramEdge = { key: `${kind} ${source} p ${target}`, kind, source, target, predicate: "p", label: "p", definedBy: "p" };
  if (opts.level !== undefined) e.level = opts.level;
  if (opts.frame !== false) e.frameLink = true;
  return e;
}

const graph = (nodes: DiagramNode[], edges: DiagramEdge[]): Pick<DiagramGraph, "nodes" | "edges"> => ({ nodes, edges });
const edgeKeys = (g: { edges: DiagramEdge[] }) => g.edges.map((e) => e.key).sort();
const framesOf = (g: ReturnType<typeof visibleGraph>) =>
  g.frames.frames.map((f) => ({ key: f.key, members: f.members, parent: f.parent, depth: f.depth }));

describe("frameTree via visibleGraph: one parent, no cycles (FR-5, AC-5)", () => {
  it("a shared member belongs to the first owner by IRI; the other link stays an edge", () => {
    const g = visibleGraph(graph([node("a"), node("b"), node("m")], [link("b", "m"), link("a", "m")]), 4);
    expect(framesOf(g)).toEqual([{ key: "a", members: ["m"], parent: undefined, depth: 0 }]);
    expect(edgeKeys(g)).toEqual(["assertion b p m"]);
  });

  it("a 2-cycle keeps the first link and draws the other as an edge", () => {
    const g = visibleGraph(graph([node("a"), node("b")], [link("b", "a"), link("a", "b")]), 4);
    expect(framesOf(g)).toEqual([{ key: "a", members: ["b"], parent: undefined, depth: 0 }]);
    expect(edgeKeys(g)).toEqual(["assertion b p a"]);
  });

  it("frames nest, outer first, with depths", () => {
    const g = visibleGraph(graph([node("a"), node("b"), node("c")], [link("b", "c"), link("a", "b")]), 4);
    expect(framesOf(g)).toEqual([
      { key: "a", members: ["b"], parent: undefined, depth: 0 },
      { key: "b", members: ["c"], parent: "a", depth: 1 },
    ]);
    expect(edgeKeys(g)).toEqual([]);
    expect(descendantsOf(g.frames, "a").sort()).toEqual(["b", "c"]);
    expect(ancestorsOf(g.frames, "c")).toEqual(["b", "a"]);
    expect(frameOf(g.frames, "b")?.members).toEqual(["c"]);
    expect(frameOf(g.frames, "c")).toBeUndefined();
  });

  it("a longer cycle and a self link are dropped", () => {
    const g = visibleGraph(graph([node("a"), node("b"), node("c")], [link("a", "b"), link("b", "c"), link("c", "a"), link("a", "a")]), 4);
    expect(framesOf(g).map((f) => f.key)).toEqual(["a", "b"]);
    expect(edgeKeys(g)).toEqual(["assertion a p a", "assertion c p a"]);
  });

  it("edges without frameLink are never frames", () => {
    const g = visibleGraph(graph([node("a"), node("b")], [link("a", "b", { frame: false })]), 4);
    expect(g.frames.frames).toEqual([]);
    expect(edgeKeys(g)).toEqual(["assertion a p b"]);
  });

  it("an owner whose visible links are all dropped is not a frame", () => {
    const g = visibleGraph(graph([node("a"), node("b"), node("m")], [link("a", "m"), link("b", "m")]), 4);
    expect(framesOf(g).map((f) => f.key)).toEqual(["a"]);
  });
});

describe("frameTree via visibleGraph: levels (FR-7, AC-7)", () => {
  it("a link whose property is at level 3 frames only from level 3", () => {
    const g = graph([node("a", 2), node("b", 2), node("c", 2)], [link("a", "b", { level: 3 }), link("a", "c", { level: 3 })]);
    const at2 = visibleGraph(g, 2);
    expect(at2.frames.frames).toEqual([]);
    expect(edgeKeys(at2)).toEqual([]);
    const at3 = visibleGraph(g, 3);
    expect(framesOf(at3)).toEqual([{ key: "a", members: ["b", "c"], parent: undefined, depth: 0 }]);
    expect(edgeKeys(at3)).toEqual([]);
  });

  it("a frame whose members are all hidden is drawn empty", () => {
    const g = graph([node("a", 2), node("b", 3), node("c", 3)], [link("a", "b", { level: 2 }), link("a", "c")]);
    expect(framesOf(visibleGraph(g, 2))).toEqual([{ key: "a", members: [], parent: undefined, depth: 0 }]);
    expect(framesOf(visibleGraph(g, 3))).toEqual([{ key: "a", members: ["b", "c"], parent: undefined, depth: 0 }]);
  });

  it("a hidden owner is no frame", () => {
    const g = graph([node("a", 3), node("b", 1)], [link("a", "b")]);
    expect(visibleGraph(g, 2).frames.frames).toEqual([]);
  });

  it("a hidden member leaves its frame but visible ones stay", () => {
    const g = graph([node("a", 1), node("b", 1), node("c", 3)], [link("a", "b"), link("a", "c")]);
    expect(framesOf(visibleGraph(g, 2))).toEqual([{ key: "a", members: ["b"], parent: undefined, depth: 0 }]);
  });

  it("an empty frame can itself be a member", () => {
    const g = graph([node("a"), node("b"), node("c", 3)], [link("a", "b"), link("b", "c")]);
    expect(framesOf(visibleGraph(g, 2))).toEqual([
      { key: "a", members: ["b"], parent: undefined, depth: 0 },
      { key: "b", members: [], parent: "a", depth: 1 },
    ]);
  });
});

// AC-1 - AC-4: the reader marks candidates, visibleGraph resolves them (plan 0006).
const X = "http://example.org/x#";
const PRE = `@prefix : <${X}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
`;

function visibleOf(turtle: string) {
  return visibleGraph(readText(PRE + turtle), 4);
}
const frameSummary = (g: ReturnType<typeof visibleGraph>) => g.frames.frames.map((f) => [f.key.slice(X.length), f.members.map((m) => m.slice(X.length))]);
const edgesOf = (g: ReturnType<typeof visibleGraph>, kind: EdgeKind) =>
  g.edges.filter((e) => e.kind === kind).map((e) => `${e.source.slice(X.length)} ${e.target.slice(X.length)}`).sort();

describe("property facts (FR-1, AC-1)", () => {
  const facts = (value: string) => `:p a owl:ObjectProperty ; :drawAs ${value} .
:a a owl:NamedIndividual ; :p :b , :c .
:b a owl:NamedIndividual .
:c a owl:NamedIndividual .
`;

  it.each(['"container"', '"container-and-domain"', '"container"^^xsd:string'])("%s frames :a around :b, :c", (value) => {
    const g = visibleOf(facts(value));
    expect(frameSummary(g)).toEqual([["a", ["b", "c"]]]);
    expect(edgesOf(g, "assertion")).toEqual([]);
  });

  it.each(['"Container"', '"frame"', '"container"@en', "1"])("%s keeps the edges and makes no frame", (value) => {
    const g = visibleOf(facts(value));
    expect(g.frames.frames).toEqual([]);
    expect(edgesOf(g, "assertion")).toEqual(["a b", "a c"]);
  });

  it("a fact to a class or an external IRI is no frame link", () => {
    const g = visibleOf(`:p a owl:ObjectProperty ; :drawAs "container" .
:a a owl:NamedIndividual ; :p :K , :ext .
:K a owl:Class .
`);
    expect(g.frames.frames).toEqual([]);
  });

  it("drawAs in another namespace counts too", () => {
    const g = visibleOf(`@prefix o: <http://other.org/o#> .
:p a owl:ObjectProperty ; o:drawAs "container" .
:a a owl:NamedIndividual ; :p :b .
:b a owl:NamedIndividual .
`);
    expect(frameSummary(g)).toEqual([["a", ["b"]]]);
  });
});

describe("domain and range (FR-2, AC-2)", () => {
  const prop = (value: string) => `:p a owl:ObjectProperty ; rdfs:domain :A ; rdfs:range :B ; :drawAs ${value} .
:A a owl:Class .
:B a owl:Class .
`;

  it("container-and-domain frames the domain around the range", () => {
    const g = visibleOf(prop('"container-and-domain"'));
    expect(frameSummary(g)).toEqual([["A", ["B"]]]);
    expect(edgesOf(g, "property")).toEqual([]);
  });

  it("container keeps the property edge", () => {
    const g = visibleOf(prop('"container"'));
    expect(g.frames.frames).toEqual([]);
    expect(edgesOf(g, "property")).toEqual(["A B"]);
  });

  it("with both values, container-and-domain wins", () => {
    const g = visibleOf(prop('"container" , "container-and-domain"'));
    expect(frameSummary(g)).toEqual([["A", ["B"]]]);
  });

  it("spec 0016 AC-8: container-and-domain with a union range", () => {
    const union = (value: string) => `:p a owl:ObjectProperty ; rdfs:domain :A ; rdfs:range [ a owl:Class ; owl:unionOf ( :B :C ) ] ; :drawAs ${value} .
:A a owl:Class .
:B a owl:Class .
:C a owl:Class .
`;
    const links = readText(PRE + union('"container-and-domain"')).edges.filter((e) => e.kind === "property");
    expect(links.map((e) => [e.source, e.target, e.frameLink])).toEqual([[`${X}A`, `${X}B`, true], [`${X}A`, `${X}C`, true]]);
    const g = visibleOf(union('"container-and-domain"'));
    expect(frameSummary(g)).toEqual([["A", ["B", "C"]]]);
    expect(edgesOf(g, "property")).toEqual([]);
    // "container" alone frames facts only, as for a named range.
    expect(edgesOf(visibleOf(union('"container"')), "property")).toEqual(["A B", "A C"]);
  });
});

describe("restrictions (FR-3, AC-3)", () => {
  const classes = `:p a owl:ObjectProperty .
:A a owl:Class .
:B a owl:Class .
:C a owl:Class .
`;

  it.each(["owl:someValuesFrom", "owl:allValuesFrom"])("%s with drawAs frames the class around the filler", (q) => {
    const g = visibleOf(`${classes}:A rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; ${q} :B ; :drawAs "container" ] .`);
    expect(frameSummary(g)).toEqual([["A", ["B"]]]);
    expect([...edgesOf(g, "some"), ...edgesOf(g, "only")]).toEqual([]);
  });

  it("a second restriction without drawAs stays an edge", () => {
    const g = visibleOf(`${classes}:A rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :B ; :drawAs "container" ] ,
  [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :C ] .`);
    expect(frameSummary(g)).toEqual([["A", ["B"]]]);
    expect(edgesOf(g, "some")).toEqual(["A C"]);
  });

  it("a hasValue restriction with drawAs stays a value edge", () => {
    const g = visibleOf(`${classes}:v a owl:NamedIndividual .
:A rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:hasValue :v ; :level 1 ; :drawAs "container" ] .`);
    expect(g.frames.frames).toEqual([]);
    expect(edgesOf(g, "value")).toEqual(["A v"]);
  });

  it("drawAs on the property alone frames no restriction edge", () => {
    const g = visibleOf(`${classes}:p :drawAs "container" .
:A rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :B ] .`);
    expect(g.frames.frames).toEqual([]);
    expect(edgesOf(g, "some")).toEqual(["A B"]);
  });

  it("container-and-domain on a restriction is ignored", () => {
    const g = visibleOf(`${classes}:A rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :B ; :drawAs "container-and-domain" ] .`);
    expect(g.frames.frames).toEqual([]);
    expect(edgesOf(g, "some")).toEqual(["A B"]);
  });

  it("two restrictions with the same edge key: a candidate when any has container", () => {
    const g = visibleOf(`${classes}:A rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :B ] ,
  [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :B ; :drawAs "container" ] .`);
    expect(frameSummary(g)).toEqual([["A", ["B"]]]);
  });
});

describe("class instances (FR-4, AC-4)", () => {
  it("a class with drawAs frames its instances", () => {
    const g = visibleOf(`:C a owl:Class ; :drawAs "container" .
:x a owl:NamedIndividual , :C .
`);
    expect(frameSummary(g)).toEqual([["C", ["x"]]]);
    expect(edgesOf(g, "type")).toEqual([]);
  });

  it("drawAs on a named individual or a datatype property makes no frame", () => {
    const g = visibleOf(`:C a owl:Class .
:d a owl:DatatypeProperty ; :drawAs "container" .
:x a owl:NamedIndividual , :C ; :drawAs "container" ; :d "1" .
:y a owl:NamedIndividual , :C .
`);
    expect(g.frames.frames).toEqual([]);
    expect(edgesOf(g, "type")).toEqual(["x C", "y C"]);
  });

  it("individuals carry the labels of their named types, sorted", () => {
    const graph = readText(`${PRE}:C a owl:Class ; rdfs:label "Zeta" .
:D a owl:Class ; rdfs:label "Alpha" .
:x a owl:NamedIndividual , :C , :D .
:y a owl:NamedIndividual .
`);
    expect(graph.nodes.find((n) => n.key === `${X}x`)?.types).toEqual(["Alpha", "Zeta"]);
    expect(graph.nodes.find((n) => n.key === `${X}y`)?.types ?? []).toEqual([]);
  });
});

describe("ACME v5 (spec 0006 Goals)", () => {
  const ACME = "http://analytical.platform.acme.org#";
  it("level 2 frames Productionization around its steps and Environment around the environments", () => {
    const g = visibleGraph(readFixture("acme-v5.owl.ttl"), 2);
    const short = (k: string) => k.slice(ACME.length);
    expect(g.frames.frames.map((f) => [short(f.key), f.members.map(short)])).toEqual([
      ["Environment", ["ACC", "DEV", "LAB", "PRD"]],
      ["Productionization", ["ACC_to_PRD", "DEV_to_ACC", "LAB_to_DEV"]],
    ]);
    // AC-6 "no hasStep edges" means the facts: with "container" the Process -> PromotionStep property edge stays (FR-2, idea 0006 Q18, Q19).
    expect(g.edges.filter((e) => e.predicate === `${ACME}hasStep`).map((e) => e.kind)).toEqual(["property"]);
    expect(g.edges.some((e) => e.kind === "type" && e.target === `${ACME}Environment`)).toBe(false);
    expect(g.edges.some((e) => e.kind === "type" && e.source === `${ACME}Productionization`)).toBe(true);
    expect(g.nodes.find((n) => n.key === `${ACME}Productionization`)?.types).toEqual(["Process"]);
  });
});
