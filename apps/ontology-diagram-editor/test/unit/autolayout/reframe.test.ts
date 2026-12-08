// Spec 0019 FR-1, FR-2, FR-6: bringing a layout in line with changed frames. A crowded hand-made
// layout, with both line shapes; every route stays valid.
import { describe, expect, it } from "vitest";
import { isValidRoute, visibleGraph, type Box, type DiagramEdge, type DiagramNode, type FrameChoices, type Layout } from "../../../src/model/index.ts";
import { nodeSize, placeNew, reframe, type FrameChange } from "../../../src/autolayout/index.ts";
import { endPoint, fitEdge, isSettled, layoutRules, outlinesOf } from "../../../src/layout/index.ts";
import { choicesOf } from "../../support/frames.ts";
import { ORTHOGONAL, VARIANT_B } from "../../support/guide.ts";

const measure = (text: string) => text.length * 7;
const KEYS = ["A", "B", "C", "D", "E", "P", "far"];
const nodes = KEYS.map((key): DiagramNode => ({ key, kind: "class", label: key, iri: key, level: 1 }));
const edge = (source: string, target: string): DiagramEdge => ({ key: `property ${source} p ${target}`, kind: "property", source, target, predicate: "p", label: "p", definedBy: "p" });
const edges = [edge("B", "A"), edge("C", "A"), edge("D", "A"), edge("B", "C"), edge("C", "E"), edge("A", "P"), edge("B", "far"), edge("D", "B"), edge("far", "A")];
const graph = { nodes, edges };
const none: FrameChange = { entered: [], released: [] };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe.each([["straight", VARIANT_B], ["orthogonal", ORTHOGONAL]] as const)("reframe, %s lines", (_name, guide) => {
  const rules = layoutRules(guide);
  const options = { guide, measure };
  const size = nodeSize(nodes[0]!, guide, measure);
  const at = (x: number, y: number): Box => ({ x, y, ...size });
  const visible = (choices: FrameChoices) => visibleGraph(graph, 1, choices);

  /** A layout of the plain graph, crowded around the place where A becomes a frame. */
  const plain = placeNew(visible({}), { nodes: { A: at(0, 0), B: at(900, 600), C: at(700, 0), D: at(0, 300), E: at(220, 120), P: at(-400, 0), far: at(900, -500) }, edges: {} }, options);

  function insideWithPadding(frame: Box, b: Box): boolean {
    const { padding, labelBand, labelPosition } = rules.frame;
    const [top, bottom] = labelPosition === "top-left" ? [padding + labelBand, padding] : [padding, padding + labelBand];
    return b.x - frame.x >= padding && b.y - frame.y >= top && frame.x + frame.w - b.x - b.w >= padding && frame.y + frame.h - b.y - b.h >= bottom;
  }

  function expectValid(layout: Layout, choices: FrameChoices) {
    const v = visible(choices);
    expect(Object.keys(layout.edges).sort()).toEqual(v.edges.map((e) => e.key).sort());
    for (const e of v.edges) expect(isValidRoute(layout.edges[e.key]!.points, layout.nodes[e.source]!, layout.nodes[e.target]!, rules.lineShape), e.key).toBe(true);
    for (const f of v.frames.frames) for (const m of f.members) expect(insideWithPadding(layout.nodes[f.key]!, layout.nodes[m]!), `${m} in ${f.key}`).toBe(true);
    expect(layout.frames ?? []).toEqual(v.frames.frames.map((f) => f.key).sort());
  }
  const expectUnmoved = (after: Layout, before: Layout, except: string[]) => {
    for (const k of KEYS) if (!except.includes(k)) expect(after.nodes[k], k).toEqual(before.nodes[k]);
  };

  const emptyA = reframe(plain, visible(choicesOf(1, { A: [] })), none, options);

  it("converts in place: an empty frame and back to the usual shape", () => {
    expectValid(emptyA, choicesOf(1, { A: [] }));
    expect(emptyA.nodes.A).toMatchObject({ x: 0, y: 0, h: rules.frame.empty.h });
    expectUnmoved(emptyA, plain, ["A"]);
    const back = reframe(emptyA, visible({}), none, options);
    expectValid(back, {});
    expect(back.nodes).toEqual(plain.nodes);
  });

  it("AC-6 enter", () => {
    let layout = emptyA;
    const members: string[] = [];
    for (const key of ["B", "C", "D"]) {
      members.push(key);
      const choices = choicesOf(1, { A: members });
      const next = reframe(layout, visible(choices), { entered: [key], released: [] }, options);
      expectValid(next, choices);
      expectUnmoved(next, layout, [key, "A"]);
      for (const other of KEYS) if (other !== key && other !== "A") expect(overlaps(next.nodes[key]!, next.nodes[other]!), `${key} over ${other}`).toBe(false);
      layout = next;
    }
  });

  it("a shape that already lies inside stays, and the frame does not grow for it", () => {
    const roomy: Layout = { ...emptyA, nodes: { ...emptyA.nodes, A: { x: -100, y: 400, w: 2000, h: 800 } } };
    const next = reframe(roomy, visible(choicesOf(1, { A: ["B"] })), { entered: ["B"], released: [] }, options);
    expect(next.nodes).toEqual(roomy.nodes);
  });

  it("AC-6 enter: the frames around the frame grow", () => {
    const before = choicesOf(1, { P: ["A"], A: [] });
    const nested = reframe(emptyA, visible(before), { entered: ["A"], released: [] }, options);
    expectValid(nested, before);
    const after = choicesOf(1, { P: ["A"], A: ["B"] });
    const next = reframe(nested, visible(after), { entered: ["B"], released: [] }, options);
    expectValid(next, after);
    expectUnmoved(next, nested, ["A", "B", "P"]);
  });

  it("AC-6 leave", () => {
    const inside = choicesOf(1, { A: ["B", "C", "D"] });
    const full = reframe(emptyA, visible(inside), { entered: ["B", "C", "D"], released: [] }, options);
    expectValid(full, inside);
    const without = choicesOf(1, { A: ["C", "D"] });
    const next = reframe(full, visible(without), { entered: [], released: [{ member: "B", from: "A" }] }, options);
    expectValid(next, without);
    expectUnmoved(next, full, ["B"]);
    for (const k of KEYS) if (k !== "B") expect(overlaps(next.nodes.B!, next.nodes[k]!), k).toBe(false);
  });

  it("AC-6 a frame takes its members along", () => {
    const b = choicesOf(1, { B: ["C"], A: [] });
    const start = reframe(emptyA, visible(b), { entered: ["C"], released: [] }, options);
    const relative = (l: Layout) => [l.nodes.C!.x - l.nodes.B!.x, l.nodes.C!.y - l.nodes.B!.y];
    const nested = choicesOf(1, { B: ["C"], A: ["B"] });
    const inside = reframe(start, visible(nested), { entered: ["B"], released: [] }, options);
    expectValid(inside, nested);
    expectUnmoved(inside, start, ["A", "B", "C"]);
    expect(relative(inside)).toEqual(relative(start));
    const out = reframe(inside, visible(b), { entered: [], released: [{ member: "B", from: "A" }] }, options);
    expectValid(out, b);
    expectUnmoved(out, inside, ["B", "C"]);
    expect(relative(out)).toEqual(relative(inside));
    for (const k of ["A", "D", "E", "P", "far"]) expect(overlaps(out.nodes.B!, out.nodes[k]!), k).toBe(false);
  });

  it("members of a frame that is converted back stay where they are", () => {
    const inside = choicesOf(1, { A: ["B", "C"] });
    const full = reframe(emptyA, visible(inside), { entered: ["B", "C"], released: [] }, options);
    const next = reframe(full, visible({}), { entered: [], released: [{ member: "B", from: "A" }, { member: "C", from: "A" }] }, options);
    expectValid(next, {});
    expectUnmoved(next, full, ["A"]);
    expect(next.nodes.A).toEqual({ ...size, x: full.nodes.A!.x, y: full.nodes.A!.y });
  });

  it("spec 0023 AC-7: a placed end keeps its relative position when its shape becomes a frame, and back", () => {
    const key = "property A p P";
    const end = { side: "top", at: 0.25 } as const;
    const contextOf = (choices: FrameChoices) => ({ rules, outlineOf: outlinesOf(visible(choices), rules) });
    const before: Layout = { ...plain, edges: { ...plain.edges, [key]: { ...plain.edges[key]!, placed: { source: end } } } };
    const start: Layout = { ...before, edges: { ...before.edges, [key]: fitEdge(before, key, contextOf({})) } };
    const inFrame = choicesOf(1, { A: ["B"] });
    const framed = reframe(start, visible(inFrame), { entered: ["B"], released: [] }, options);
    expect(framed.nodes.A).not.toEqual(start.nodes.A);
    expect(reframe(start, visible({}), none, options)).toBe(start);
    expect(reframe(framed, visible(inFrame), none, options)).toBe(framed);
    const back = reframe(framed, visible({}), { entered: [], released: [{ member: "B", from: "A" }] }, options);
    for (const [layout, choices] of [[framed, inFrame], [back, {}]] as const) {
      const ctx = contextOf(choices);
      expect(layout.edges[key]!.placed).toEqual({ source: end });
      expect(layout.edges[key]!.points[0]).toEqual(endPoint(end, layout.nodes.A!, ctx.outlineOf("A")));
      expect(isSettled(layout, key, ctx)).toBe(true);
    }
  });

  it("returns the same layout when nothing differs", () => {
    expect(reframe(emptyA, visible(choicesOf(1, { A: [] })), none, options)).toBe(emptyA);
    expect(reframe(plain, visible({}), none, options)).toBe(plain);
  });

  it("placeNew moves a member that lies outside its kept frame inside, instead of stretching the frame", () => {
    const choices = choicesOf(1, { A: ["B"] });
    const placed = placeNew(visible(choices), { nodes: emptyA.nodes, edges: plain.edges }, options);
    expectValid(placed, choices);
    expect(placed.nodes.A!.w).toBeLessThan(500);
    expectUnmoved(placed, emptyA, ["A", "B"]);
  });

  it("placeNew moves a released shape out of its kept frame", () => {
    const full = reframe(emptyA, visible(choicesOf(1, { A: ["B"] })), { entered: ["B"], released: [] }, options);
    const choices = choicesOf(1, { A: [] });
    const placed = placeNew(visible(choices), full, { ...options, released: [{ member: "B", from: "A" }] });
    expectValid(placed, choices);
    expect(overlaps(placed.nodes.A!, placed.nodes.B!)).toBe(false);
  });
});
