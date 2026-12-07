// Spec 0019 FR-5, FR-7 and the frame tree of spec 0006: visibleGraph with the user's settled choices.
import { describe, expect, it } from "vitest";
import {
  ancestorsOf,
  descendantsOf,
  EDGE_KINDS,
  frameOf,
  visibleGraph,
  type DiagramEdge,
  type DiagramGraph,
  type DiagramNode,
  type EdgeKind,
  type FrameChoices,
  type Level,
} from "../../../src/model/index.ts";
import { choicesOf, V5_FRAMES } from "../../support/frames.ts";
import { readFixture, readText } from "../reader/helpers.ts";

const node = (key: string, level: Level = 1): DiagramNode => ({ key, kind: "individual", label: key, iri: key, level });

function link(source: string, target: string, kind: EdgeKind = "assertion"): DiagramEdge {
  return { key: `${kind} ${source} p ${target}`, kind, source, target, predicate: "p", label: "p", definedBy: "p" };
}

const graph = (nodes: DiagramNode[], edges: DiagramEdge[]): Pick<DiagramGraph, "nodes" | "edges"> => ({ nodes, edges });
const edgeKeys = (g: { edges: DiagramEdge[] }) => g.edges.map((e) => e.key).sort();
const framesOf = (g: ReturnType<typeof visibleGraph>) =>
  g.frames.frames.map((f) => ({ key: f.key, members: f.members, parent: f.parent, depth: f.depth }));

describe("hidden arrows (FR-5)", () => {
  it("AC-5 every arrow kind, both directions", () => {
    const edges = EDGE_KINDS.flatMap((kind) => [link("a", "b", kind), link("b", "a", kind)]);
    const g = graph([node("a"), node("b")], edges);
    expect(visibleGraph(g, 4).edges).toHaveLength(2 * EDGE_KINDS.length);
    expect(visibleGraph(g, 4, choicesOf(1, { a: ["b"] })).edges).toEqual([]);
  });

  it("AC-5 arrows that stay", () => {
    const nodes = ["a", "b", "c", "n", "out"].map((k) => node(k));
    // a holds b and c; c holds n.
    const stay = [link("b", "c"), link("b", "out"), link("out", "a"), link("a", "n"), link("a", "a"), link("b", "b")];
    const g = visibleGraph(graph(nodes, [link("a", "b"), link("c", "a"), link("n", "c"), ...stay]), 4, choicesOf(1, { a: ["b", "c"], c: ["n"] }));
    expect(edgeKeys(g)).toEqual(stay.map((e) => e.key).sort());
  });

  it("an empty frame hides nothing", () => {
    const g = visibleGraph(graph([node("a"), node("b")], [link("a", "b")]), 4, choicesOf(1, { a: [] }));
    expect(framesOf(g)).toEqual([{ key: "a", members: [], parent: undefined, depth: 0 }]);
    expect(edgeKeys(g)).toEqual(["assertion a p b"]);
  });
});

describe("frame tree", () => {
  it("frames nest, outer first, with depths", () => {
    const g = visibleGraph(graph([node("a"), node("b"), node("c")], [link("b", "c"), link("a", "b")]), 4, choicesOf(1, { a: ["b"], b: ["c"] }));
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

  it("AC-7 a frame applies from its level on, and later levels add members", () => {
    const g = graph(["a", "b", "c"].map((k) => node(k)), [link("a", "b"), link("a", "c")]);
    const choices: FrameChoices = { 2: { made: ["a"], members: { a: ["b"] } }, 3: { made: [], members: { a: ["c"] } } };
    const members = ([1, 2, 3, 4] as Level[]).map((level) => visibleGraph(g, level, choices).frames.frames.map((f) => f.members));
    expect(members).toEqual([[], [["b"]], [["b", "c"]], [["b", "c"]]]);
    expect(edgeKeys(visibleGraph(g, 1, choices))).toHaveLength(2);
    expect(edgeKeys(visibleGraph(g, 2, choices))).toEqual(["assertion a p c"]);
  });
});

describe("type labels of individuals (spec 0006 FR-6)", () => {
  const X = "http://example.org/x#";
  const PRE = `@prefix : <${X}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
`;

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
    const g = visibleGraph(readFixture("acme-v5.owl.ttl"), 2, V5_FRAMES);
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
