// Spec 0019 FR-4, FR-7 - FR-9, FR-12 (ADR-1013): settling the user's frame choices across levels.
import { describe, expect, it } from "vitest";
import { definedAt, settleFrames, type DiagramEdge, type DiagramNode, type FrameChoices, type Level } from "../../../src/model/index.ts";

const node = (key: string, level: Level = 1): DiagramNode => ({ key, kind: "class", label: key, iri: key, level });
function link(source: string, target: string, level?: Level): DiagramEdge {
  const e: DiagramEdge = { key: `property ${source} p ${target}`, kind: "property", source, target, predicate: "p", label: "p", definedBy: "p" };
  return level === undefined ? e : { ...e, level };
}
const nodes = ["A", "B", "C", "X"].map((k) => node(k));
/** Every pair is linked, in one direction only. */
const full = { nodes, edges: [link("B", "A"), link("A", "C"), link("B", "C"), link("X", "A"), link("B", "X"), link("C", "X")] };

describe("settleFrames: levels (FR-7, FR-8)", () => {
  const choices: FrameChoices = { 2: { made: ["A"], members: { A: ["B"] } }, 3: { made: [], members: { A: ["C"] } } };

  it("AC-7 inherited and added", () => {
    const settled = settleFrames(full, choices);
    expect(settled.dropped).toEqual([]);
    expect(settled.choices).toEqual(choices);
    expect(definedAt(choices, "A")).toBe(2);
    expect(definedAt(choices, "A", "B")).toBe(2);
    expect(definedAt(choices, "A", "C")).toBe(3);
    expect(definedAt(choices, "C")).toBeUndefined();
  });

  it("AC-8 a frame that is no longer made releases the members added at a more detailed level", () => {
    const settled = settleFrames(full, { 3: choices[3]! });
    expect(settled.choices).toEqual({});
    expect(settled.dropped).toEqual([{ level: 3, owner: "A", member: "C", reason: "stale" }]);
  });

  it("a frame made at level 2 that exists at level 3 becomes a level 2 frame; level 3 additions stay", () => {
    const settled = settleFrames(full, { 2: { made: ["A"], members: {} }, 3: { made: ["A"], members: { A: ["C"] } } });
    expect(settled.choices).toEqual({ 2: { made: ["A"], members: {} }, 3: { made: [], members: { A: ["C"] } } });
    expect(settled.dropped).toEqual([{ level: 3, owner: "A", reason: "redundant" }]);
  });

  it("a repeated member is redundant", () => {
    const settled = settleFrames(full, { 2: { made: ["A"], members: { A: ["B"] } }, 4: { made: [], members: { A: ["B"] } } });
    expect(settled.choices).toEqual({ 2: { made: ["A"], members: { A: ["B"] } } });
    expect(settled.dropped).toEqual([{ level: 4, owner: "A", member: "B", reason: "redundant" }]);
  });
});

describe("settleFrames: one parent, no cycles (FR-4, FR-9)", () => {
  it("AC-9 second parent: the less detailed level wins", () => {
    const settled = settleFrames(full, { 2: { made: ["B"], members: { B: ["X"] } }, 3: { made: ["A"], members: { A: ["X"] } } });
    expect(settled.choices).toEqual({ 2: { made: ["B"], members: { B: ["X"] } }, 3: { made: ["A"], members: {} } });
    expect(settled.dropped).toEqual([{ level: 3, owner: "A", member: "X", reason: "conflict", winner: { owner: "B", level: 2 } }]);
  });

  it("AC-9 cycle: the membership that would close it is dropped", () => {
    const settled = settleFrames(full, { 2: { made: ["A", "B"], members: { A: ["B"] } }, 3: { made: ["C"], members: { B: ["C"], C: ["A"] } } });
    expect(settled.choices[3]).toEqual({ made: ["C"], members: { B: ["C"] } });
    expect(settled.dropped).toEqual([{ level: 3, owner: "C", member: "A", reason: "conflict", winner: { owner: "B", level: 3 } }]);
  });

  it("within a level the first owner by IRI wins, whatever the stored order", () => {
    const settled = settleFrames(full, { 1: { made: ["B", "A"], members: { B: ["X"], A: ["X"] } } });
    expect(settled.choices).toEqual({ 1: { made: ["A", "B"], members: { A: ["X"] } } });
  });
});

describe("settleFrames: changed ontology (FR-12)", () => {
  const made: FrameChoices = { 2: { made: ["A"], members: { A: ["B"] } } };

  it("a member without a link, or gone, is stale; the frame stays, empty", () => {
    for (const graph of [{ nodes, edges: [] }, { nodes: [node("A")], edges: [link("B", "A")] }]) {
      const settled = settleFrames(graph, made);
      expect(settled.choices).toEqual({ 2: { made: ["A"], members: {} } });
      expect(settled.dropped).toEqual([{ level: 2, owner: "A", member: "B", reason: "stale" }]);
    }
  });

  it("an owner that is gone drops the frame and its members", () => {
    const settled = settleFrames({ nodes: [node("B")], edges: [] }, made);
    expect(settled.choices).toEqual({});
    expect(settled.dropped.map((d) => [d.owner, d.member, d.reason])).toEqual([["A", undefined, "stale"], ["A", "B", "stale"]]);
  });

  it("a link drawn only from level 3 does not count at level 2; one of several links is enough", () => {
    const late = { nodes, edges: [link("B", "A", 3)] };
    expect(settleFrames(late, made).dropped).toHaveLength(1);
    expect(settleFrames(late, { 2: { made: ["A"], members: {} }, 3: { made: [], members: { A: ["B"] } } }).dropped).toEqual([]);
    expect(settleFrames({ nodes, edges: [link("B", "A", 3), link("A", "B")] }, made).dropped).toEqual([]);
  });

  it("a shape is never a member of itself", () => {
    expect(settleFrames({ nodes, edges: [link("A", "A")] }, { 1: { made: ["A"], members: { A: ["A"] } } }).choices).toEqual({ 1: { made: ["A"], members: {} } });
  });

  it("settling twice changes nothing more", () => {
    const once = settleFrames(full, { 2: { made: ["B"], members: { B: ["X"] } }, 3: { made: ["A", "B"], members: { A: ["X", "C"] } } });
    expect(settleFrames(full, once.choices)).toEqual({ choices: once.choices, dropped: [] });
  });
});
