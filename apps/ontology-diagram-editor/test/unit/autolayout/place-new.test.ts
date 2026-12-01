import { describe, expect, it } from "vitest";
import { edgeKey, type Box, type DiagramEdge, type DiagramNode, type Layout } from "../../../src/model/index.ts";
import { placeNew } from "../../../src/autolayout/index.ts";
import { routeBetween } from "../../../src/layout/index.ts";
import { invalidRoutes } from "../layout/helpers.ts";
import { ORTHOGONAL, RULES } from "../../support/guide.ts";

const measure = (text: string) => text.length * 7;
const node = (key: string): DiagramNode => ({ key, kind: "class", label: key.slice(-1), iri: key, level: 1 });
const edge = (source: string, target: string, label = ""): DiagramEdge => ({
  key: edgeKey("subclass", source, "http://p", target),
  kind: "subclass",
  source,
  target,
  predicate: "http://p",
  label,
  definedBy: source,
});

const A = "http://x#A";
const B = "http://x#B";
const C = "http://x#C";
const N = "http://x#N";
const L = "http://x#L";

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const center = (b: Box) => [b.x + b.w / 2, b.y + b.h / 2] as const;

describe("placeNew (FR-18)", () => {
  const boxA = { x: 0, y: 0, w: 64, h: 32 };
  const boxB = { x: 200, y: 0, w: 64, h: 32 };
  const boxC = { x: 100, y: 200, w: 64, h: 32 };
  const kept: Layout = {
    nodes: { [A]: boxA, [B]: boxB, [C]: boxC },
    edges: { [edge(A, B).key]: { points: routeBetween(boxA, boxB, 0, RULES) } },
  };

  it("nothing else moves and kept routes stay as they are", () => {
    const graph = { nodes: [node(A), node(B), node(C), node(N)], edges: [edge(A, B), edge(N, A)] };
    const placed = placeNew(graph, kept, { guide: ORTHOGONAL, measure });
    for (const key of [A, B, C]) expect(placed.nodes[key]).toEqual(kept.nodes[key]);
    expect(placed.edges[edge(A, B).key]).toEqual(kept.edges[edge(A, B).key]);
  });

  it("a new node lands near its placed neighbours without overlapping any box", () => {
    const graph = { nodes: [node(A), node(B), node(C), node(N)], edges: [edge(N, A), edge(N, B)] };
    const placed = placeNew(graph, kept, { guide: ORTHOGONAL, measure });
    const box = placed.nodes[N]!;
    for (const key of [A, B, C]) expect(overlaps(box, placed.nodes[key]!), key).toBe(false);
    const [nx, ny] = center(box);
    expect(Math.hypot(nx - 132, ny - 16)).toBeLessThan(150); // centroid of A and B is (132, 16)
  });

  it("a node without placed neighbours goes right of the diagram", () => {
    const graph = { nodes: [node(A), node(B), node(C), node(L)], edges: [] };
    const box = placeNew(graph, kept, { guide: ORTHOGONAL, measure }).nodes[L]!;
    expect(box.x).toBeGreaterThanOrEqual(264);
  });

  it("new edges get valid routes, labelled ones a default offset", () => {
    const graph = { nodes: [node(A), node(B), node(C), node(N)], edges: [edge(A, B), edge(N, C, "rel"), edge(C, A)] };
    const placed = placeNew(graph, kept, { guide: ORTHOGONAL, measure });
    expect(invalidRoutes(placed)).toEqual([]);
    expect(placed.edges[edge(N, C, "rel").key]!.label).toEqual({ dx: 0, dy: -10 });
    expect(placed.edges[edge(C, A).key]!.label).toBeUndefined();
  });

  it("several new nodes do not overlap each other", () => {
    const extra = Array.from({ length: 12 }, (_, i) => node(`http://x#New${i}`));
    const graph = { nodes: [node(A), node(B), node(C), ...extra], edges: extra.map((n) => edge(n.key, A)) };
    const placed = placeNew(graph, kept, { guide: ORTHOGONAL, measure });
    const boxes = Object.values(placed.nodes);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i]!, boxes[j]!)).toBe(false);
  });

  it("drops layout entries for elements no longer in the graph", () => {
    const placed = placeNew({ nodes: [node(A), node(B)], edges: [] }, kept, { guide: ORTHOGONAL, measure });
    expect(Object.keys(placed.nodes).sort()).toEqual([A, B]);
    expect(placed.edges).toEqual({});
  });
});
