// Spec 0006 FR-9 (moving), FR-10 (resizing): AC-9, AC-10 (clamp). Plan 0006: frame padding 16, label
// band 40, minimum width label + 24, empty frame max(160, label + 24) x 96.
import { describe, expect, it } from "vitest";
import {
  edgeKey,
  isValidRoute,
  visibleGraph,
  type Box,
  type DiagramEdge,
  type DiagramNode,
  type Layout,
} from "../../../src/model/index.ts";
import {
  FRAME_EMPTY,
  FRAME_LABEL_BAND,
  FRAME_PADDING,
  frameContext,
  growFrames,
  minFrameBox,
  moveNodes,
  resizeFrame,
  type FrameHandle,
} from "../../../src/layout/index.ts";

const P = FRAME_PADDING;
const node = (key: string): DiagramNode => ({ key, kind: "individual", label: key, iri: key, level: 1 });
const link = (source: string, target: string): DiagramEdge => ({
  key: edgeKey("assertion", source, "has", target),
  kind: "assertion",
  source,
  target,
  predicate: "has",
  label: "has",
  definedBy: source,
  frameLink: true,
});
const plain = (source: string, target: string): DiagramEdge => ({ ...link(source, target), key: edgeKey("assertion", source, "p", target), predicate: "p", frameLink: undefined as never });

// outer ⊃ inner ⊃ {m}; outer ⊃ {n}; x is a non-member lying inside outer; y is outside and linked to inner.
const graph = visibleGraph(
  {
    nodes: ["outer", "inner", "m", "n", "x", "y"].map(node),
    edges: [link("outer", "inner"), link("inner", "m"), link("outer", "n"), { ...plain("inner", "y") }],
  },
  4,
);
const ctx = frameContext(graph, (text) => text.length * 8);
const yEdge = edgeKey("assertion", "inner", "p", "y");

const layout: Layout = {
  nodes: {
    outer: { x: 0, y: 0, w: 400, h: 300 },
    inner: { x: 20, y: 20, w: 200, h: 150 },
    m: { x: 40, y: 40, w: 80, h: 32 },
    n: { x: 260, y: 40, w: 80, h: 32 },
    x: { x: 260, y: 150, w: 80, h: 32 },
    y: { x: 600, y: 60, w: 80, h: 32 },
  },
  edges: { [yEdge]: { points: [[220, 76], [600, 76]] } },
  frames: ["inner", "outer"],
};

const contains = (outer: Box, inner: Box) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

describe("frame context", () => {
  it("label width is the wider of name and type line", () => {
    expect(ctx.labelWidth("outer")).toBe("individual".length * 8);
    expect(ctx.tree.frames.map((f) => f.key)).toEqual(["outer", "inner"]);
  });
});

describe("minFrameBox", () => {
  it("is the members' box plus padding and the label band", () => {
    expect(minFrameBox(layout, ctx, "inner")).toEqual({ x: 40 - P, y: 40 - P, w: 80 + 2 * P, h: 32 + 2 * P + FRAME_LABEL_BAND });
  });

  it("is at least the label width + 24 wide", () => {
    const narrow: Layout = { ...layout, nodes: { ...layout.nodes, m: { x: 40, y: 40, w: 10, h: 10 } } };
    expect(minFrameBox(narrow, ctx, "inner").w).toBe(ctx.labelWidth("inner") + 24);
  });

  it("an empty frame has the default size at its position", () => {
    const empty = frameContext(visibleGraph({ nodes: [node("e")], edges: [{ ...link("e", "gone") }] }, 4), (t) => t.length * 8);
    const l: Layout = { nodes: { e: { x: 5, y: 6, w: 10, h: 10 } }, edges: {}, frames: ["e"] };
    expect(minFrameBox(l, empty, "e")).toEqual({ x: 5, y: 6, w: Math.max(FRAME_EMPTY.w, empty.labelWidth("e") + 24), h: FRAME_EMPTY.h });
  });
});

describe("moving frames (FR-9, AC-9)", () => {
  it("moving a frame moves its descendants only", () => {
    const after = moveNodes(layout, ["outer"], 30, 10, ctx);
    for (const k of ["outer", "inner", "m", "n"]) expect(after.nodes[k]).toEqual({ ...layout.nodes[k]!, x: layout.nodes[k]!.x + 30, y: layout.nodes[k]!.y + 10 });
    expect(after.nodes.x).toEqual(layout.nodes.x);
    expect(after.nodes.y).toEqual(layout.nodes.y);
    expect(after.frames).toEqual(["inner", "outer"]);
    const route = after.edges[yEdge]!.points;
    expect(isValidRoute(route, after.nodes.inner!, after.nodes.y!)).toBe(true);
  });

  it("without a context only the given keys move (as before)", () => {
    const after = moveNodes(layout, ["outer"], 30, 10);
    expect(after.nodes.m).toEqual(layout.nodes.m);
  });

  it("moving a member past the right border grows frame and parent, left/top fixed", () => {
    const after = moveNodes(layout, ["m"], 400, 0, ctx);
    const m = after.nodes.m!;
    const inner = after.nodes.inner!;
    const outer = after.nodes.outer!;
    expect(contains(inner, m)).toBe(true);
    expect(inner.x + inner.w).toBeGreaterThanOrEqual(m.x + m.w + P);
    expect(contains(outer, inner)).toBe(true);
    expect([inner.x, inner.y, outer.x, outer.y]).toEqual([20, 20, 0, 0]);
    expect(after.nodes.n).toEqual(layout.nodes.n);
    expect(isValidRoute(after.edges[yEdge]!.points, inner, after.nodes.y!)).toBe(true);
  });

  it("frames never shrink by themselves", () => {
    const after = moveNodes(layout, ["m"], -2, -5, ctx);
    expect(after.nodes.inner).toEqual({ x: 20, y: 19, w: 200, h: 151 });
    expect(after.nodes.outer).toEqual(layout.nodes.outer);
  });

  it("growFrames leaves a layout whose members fit unchanged", () => {
    expect(growFrames(layout, ctx)).toBe(layout);
  });
});

describe("resizeFrame (FR-10, AC-10)", () => {
  const min = minFrameBox(layout, ctx, "inner");
  const handles: FrameHandle[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];

  it.each(handles)("%s: outwards grows, inwards stops at the minimum box", (handle) => {
    const sx = handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0;
    const sy = handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0;
    const grown = resizeFrame(layout, ctx, { key: "inner", handle, dx: 20 * sx, dy: 20 * sy }).nodes.inner!;
    const before = layout.nodes.inner!;
    expect(grown.w).toBe(before.w + 20 * Math.abs(sx));
    expect(grown.h).toBe(before.h + 20 * Math.abs(sy));
    const shrunk = resizeFrame(layout, ctx, { key: "inner", handle, dx: -1000 * sx, dy: -1000 * sy }).nodes.inner!;
    expect(contains(shrunk, min)).toBe(true);
    if (sx > 0) expect(shrunk.x + shrunk.w).toBe(min.x + min.w);
    if (sx < 0) expect(shrunk.x).toBe(min.x);
    if (sy > 0) expect(shrunk.y + shrunk.h).toBe(min.y + min.h);
    if (sy < 0) expect(shrunk.y).toBe(min.y);
  });

  it("an empty frame keeps its default minimum size", () => {
    const empty = frameContext(visibleGraph({ nodes: [node("e")], edges: [{ ...link("e", "gone") }] }, 4), (t) => t.length * 8);
    const l: Layout = { nodes: { e: { x: 0, y: 0, w: 300, h: 200 } }, edges: {}, frames: ["e"] };
    const shrunk = resizeFrame(l, empty, { key: "e", handle: "nw", dx: 1000, dy: 1000 }).nodes.e!;
    expect(shrunk).toEqual({ x: 300 - FRAME_EMPTY.w, y: 200 - FRAME_EMPTY.h, w: FRAME_EMPTY.w, h: FRAME_EMPTY.h });
  });

  it("growing a nested frame grows its parent and keeps routes valid", () => {
    const after = resizeFrame(layout, ctx, { key: "inner", handle: "e", dx: 300, dy: 0 });
    expect(after.nodes.inner!.w).toBe(500);
    expect(contains(after.nodes.outer!, after.nodes.inner!)).toBe(true);
    expect(isValidRoute(after.edges[yEdge]!.points, after.nodes.inner!, after.nodes.y!)).toBe(true);
    expect(after.frames).toEqual(["inner", "outer"]);
  });
});
