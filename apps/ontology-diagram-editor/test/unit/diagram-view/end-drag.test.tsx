// @vitest-environment jsdom
// Spec 0023 FR-1 to FR-4, FR-11 (AC-1 to AC-4, AC-11): dragging the end of a selected arrow along the outline of its shape.
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { cornerRadius } from "../../../src/guide/index.ts";
import { endPoint, frameContext, layoutRules, nearestEnd, routeBetween } from "../../../src/layout/index.ts";
import { edgeKey, visibleGraph, type DiagramEdge, type DiagramNode, type Layout, type Point, type Side } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { c1, C, gridOf, gridTtl, r1, R, VIA, W, withShapes } from "../../support/grids.ts";
import { measureText, ORTHOGONAL, RULES, STRAIGHT, VARIANT_B } from "../../support/guide.ts";

afterEach(cleanup);

const [A, B, D] = ["http://x#A", "http://x#B", "http://x#D"];
const key = edgeKey("property", A, "http://x#p", B);
const nodes = [A, B, D].map((k): DiagramNode => ({ key: k, kind: "class", label: k.slice(-1), iri: k, level: 1 }));
const edges: DiagramEdge[] = [{ key, kind: "property", source: A, target: B, predicate: "http://x#p", label: "p", definedBy: "http://x#p" }];
const boxA = { x: 0, y: 0, w: 200, h: 200 };
const boxB = { x: 600, y: 400, w: 200, h: 200 };
const boxD = { x: 900, y: 420, w: 200, h: 40 };

describe.each([["straight", VARIANT_B, STRAIGHT], ["orthogonal", ORTHOGONAL, RULES]] as const)("dragging an end, %s lines", (_shape, guide, rules) => {
  const layout: Layout = { nodes: { [A]: boxA, [B]: boxB, [D]: boxD }, edges: { [key]: { points: routeBetween(boxA, boxB, 0, rules) } } };

  function setup(start = layout, scale = 1) {
    const onEdit = vi.fn<(edit: (l: Layout) => Layout) => void>();
    const onSelect = vi.fn();
    const { container } = render(<DiagramView guide={guide} graph={{ nodes, edges }} layout={start} selection={{ kind: "edge", key }} viewport={{ tx: 0, ty: 0, scale }} onEdit={onEdit} onSelect={onSelect} />);
    const handle = (end: "source" | "target") => container.querySelector(`.end-handle[data-end="${end}"]`)!;
    const at = ([x, y]: Point) => ({ clientX: x * scale, clientY: y * scale, pointerId: 1 });
    const press = (end: "source" | "target", more: object = {}) => {
      const { points } = start.edges[key]!;
      fireEvent.pointerDown(handle(end), { button: 0, ...at(end === "source" ? points[0]! : points.at(-1)!), ...more });
    };
    const move = (to: Point, more: object = {}) => fireEvent.pointerMove(window, { ...at(to), ...more });
    const release = (to: Point, more: object = {}) => fireEvent.pointerUp(window, { ...at(to), ...more });
    const route = () => container.querySelector("g.edge path.route")!.getAttribute("d")!.slice(1).split(" L").map((p) => p.split(" ").map(Number) as Point);
    const result = () => onEdit.mock.calls[0]![0](start).edges[key]!;
    return { container, onEdit, onSelect, handle, press, move, release, route, result };
  }

  it("AC-1 four sides: the end is on the side, previewed during the drag and committed as one edit", () => {
    const places: [Side, Point, Point][] = [["top", [650, 380], [650, 400]], ["right", [830, 450], [800, 450]], ["bottom", [750, 590], [750, 600]], ["left", [300, 550], [600, 550]]];
    for (const [side, pointer, point] of places) {
      const s = setup();
      const element = s.handle("target");
      s.press("target");
      s.move(pointer);
      expect(s.route().at(-1)).toEqual(point);
      expect(s.route()[0]).toEqual(layout.edges[key]!.points[0]);
      expect(s.handle("target")).toBe(element);
      expect([element.getAttribute("cx"), element.getAttribute("cy")].map(Number)).toEqual(point);
      expect(s.onEdit).not.toHaveBeenCalled();
      s.release(pointer);
      expect(s.onEdit).toHaveBeenCalledTimes(1);
      expect(s.result().points.at(-1)).toEqual(point);
      expect(s.result().placed!.target!.side).toBe(side);
      expect(Object.keys(s.result().placed!)).toEqual(["target"]);
      cleanup();
    }
  });

  it("AC-1 dropped on a third shape: at the nearest point of its own shape", () => {
    const s = setup();
    s.press("target");
    s.move([1000, 440]);
    s.release([1000, 440]);
    expect(s.result().points.at(-1)).toEqual([800, 440]);
    expect(Object.keys(s.onEdit.mock.calls[0]![0](layout).edges)).toEqual([key]);
  });

  it("AC-2 a click changes nothing; up to 4 px is a click", () => {
    const s = setup();
    const [x, y] = layout.edges[key]!.points[0]!;
    s.press("source");
    s.move([x + 4, y - 4]);
    s.release([x + 4, y - 4]);
    expect(s.onEdit).not.toHaveBeenCalled();
    expect(s.onSelect).toHaveBeenCalledWith({ kind: "edge", key });
    expect(s.route()).toEqual(layout.edges[key]!.points);
  });

  const snapping = [0.5, 1, 2].flatMap((scale) => [0.25, 0.5, 0.75].flatMap((at) => [[5, false, true], [-5, false, true], [8, false, false], [5, true, false]].map(([px, alt, snaps]) => ({ scale, at, px: px as number, alt: alt as boolean, snaps: snaps as boolean }))));
  it.each(snapping)("AC-3 zoom $scale, $px px from $at, Alt $alt: snaps $snaps", ({ scale, at, px, alt, snaps }) => {
    for (const side of ["bottom", "left"] as const) {
      const s = setup(layout, scale);
      const along = at * 200 + px / scale;
      const pointer: Point = side === "bottom" ? [boxB.x + along, 630] : [570, boxB.y + along];
      s.press("target");
      s.move(pointer, { altKey: alt });
      s.release(pointer, { altKey: alt });
      const { placed, points } = s.result();
      expect(placed!.target!.side).toBe(side);
      if (snaps) expect(placed!.target!.at).toBe(at);
      else expect(placed!.target!.at).toBeCloseTo(along / 200, 3);
      const axis = side === "bottom" ? 0 : 1;
      const offset = points.at(-1)![axis] - (axis === 0 ? boxB.x : boxB.y);
      expect(Math.abs(offset - (snaps ? at * 200 : along))).toBeLessThanOrEqual(0.5);
      cleanup();
    }
  });

  it("Alt at the press drags the end too", () => {
    const s = setup();
    s.press("source", { altKey: true });
    s.move([53, 230], { altKey: true });
    s.release([53, 230], { altKey: true });
    expect(s.result().placed).toEqual({ source: { side: "bottom", at: 0.265 } });
  });

  it("AC-11 Escape cancels the drag", () => {
    const s = setup();
    s.press("target");
    s.move([650, 380]);
    expect(s.route()).not.toEqual(layout.edges[key]!.points);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(s.route()).toEqual(layout.edges[key]!.points);
    s.release([650, 380]);
    expect(s.onEdit).not.toHaveBeenCalled();
  });

  it("a refused position: the end stays where the arrow still had a length", () => {
    // B touches A: the middle of A's right side is also the middle of B's left side.
    const touching = { ...boxB, x: 200, y: 0 };
    const start: Layout = { nodes: { ...layout.nodes, [B]: touching }, edges: { [key]: { points: [[200, 100], [300, 250], [400, 100]] } } };
    if (rules === RULES) start.edges[key] = { points: [[200, 100], [230, 100], [230, -30], [300, -30], [300, 0]] };
    const s = setup(start);
    s.press("target");
    s.move([200, 100]);
    s.release([200, 100]);
    expect(s.onEdit).not.toHaveBeenCalled();
    s.press("target");
    s.move([350, 220]);
    const before = s.route();
    s.move([200, 100]);
    expect(s.route()).toEqual(before);
    s.release([200, 100]);
    expect(s.result().placed).toEqual({ target: { side: "bottom", at: 0.75 } });
  });

  it("the handles have the same size on screen at every zoom and are drawn last", () => {
    for (const scale of [0.5, 1, 2]) {
      const { container } = setup(layout, scale);
      const handles = [...container.querySelectorAll(".end-handle")];
      expect(handles.map((h) => h.getAttribute("data-end"))).toEqual(["source", "target"]);
      for (const h of handles) {
        expect(Number(h.getAttribute("r")) * scale).toBe(5);
        expect(Number(h.getAttribute("stroke-width")) * scale).toBe(1);
      }
      expect([...container.querySelectorAll("g.viewport *")].at(-1)).toBe(handles[1]);
      cleanup();
    }
  });
});

describe("AC-4 the outline that ends are placed on is the drawn one", () => {
  it("same radii as the drawn rx: class, pill, frame, grid, bars and headings", async () => {
    const read = readOntology(gridTtl(`${VIA}:r1 :via :c1 .\n:F a owl:NamedIndividual ; rdfs:label "F" ; :level 1 .\n:X a owl:Class ; rdfs:label "X" ; :level 1 .\n:Y a owl:NamedIndividual ; rdfs:label "Y" ; :level 1 .\n`));
    if (!read.ok) throw new Error("parse");
    const F = W.replace("#W", "#F");
    const choices = withShapes(gridOf(1));
    choices[1] = { ...choices[1]!, made: [F] };
    const graph = visibleGraph(read.graph, 1, choices);
    const layout = await autoLayout(graph, { guide: VARIANT_B, measure: measureText });
    const ctx = frameContext(graph, measureText, layoutRules(VARIANT_B));
    const { container } = render(<DiagramView guide={VARIANT_B} measure={measureText} graph={graph} layout={layout} onEdit={() => undefined} onSelect={() => undefined} />);
    expect([F, W, C, R, c1, r1].every((k) => layout.nodes[k])).toBe(true);
    const kinds = new Set<string>();
    for (const [k, box] of Object.entries(layout.nodes)) {
      const rect = container.querySelector(`[data-key="${k}"] > :is(.node-box, .frame-box, .bar-box)`)!;
      const { spec, turned } = ctx.outlineOf(k);
      const drawn = [rect.getAttribute("width"), rect.getAttribute("height")].map(Number);
      expect(drawn, k).toEqual(turned ? [box.h, box.w] : [box.w, box.h]);
      expect(Number(rect.getAttribute("rx") ?? 0), k).toBe(cornerRadius(spec, { h: drawn[1]! }) ?? 0);
      kinds.add(`${rect.getAttribute("class")} ${spec.kind}${turned ? " turned" : ""}`);
      const corner: Point = [box.x - 20, box.y - 20];
      expect(endPoint(nearestEnd(corner, box, ctx.outlineOf(k)), box, ctx.outlineOf(k))[0]).toBeGreaterThanOrEqual(box.x);
    }
    expect(kinds.size).toBeGreaterThanOrEqual(5);
  });
});
