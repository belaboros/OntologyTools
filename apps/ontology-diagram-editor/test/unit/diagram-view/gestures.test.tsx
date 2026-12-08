// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { choicesOf } from "../../support/frames.ts";
import { edgeKey, visibleGraph, type DiagramEdge, type DiagramNode, type Layout } from "../../../src/model/index.ts";
import { labelPosition, moveLabel, moveNode, moveNodes, moveSegment, routeBetween } from "../../../src/layout/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { arrangeBars, frameContext } from "../../../src/layout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { c1, gridOf, gridTtl, r1, VIA, W } from "../../support/grids.ts";
import { invalidRoutes } from "../layout/helpers.ts";
import { measureText, ORTHOGONAL, RULES, STRAIGHT, VARIANT_B, withGuide, routesOf } from "../../support/guide.ts";

const A = "http://x#A";
const B = "http://x#B";
const key = edgeKey("property", A, "http://x#p", B);
const nodes: DiagramNode[] = [
  { key: A, kind: "class", label: "A", iri: A, level: 1 },
  { key: B, kind: "class", label: "B", iri: B, level: 1 },
];
const edges: DiagramEdge[] = [{ key, kind: "property", source: A, target: B, predicate: "http://x#p", label: "p", definedBy: "http://x#p" }];
const boxA = { x: 0, y: 0, w: 100, h: 40 };
const boxB = { x: 300, y: 200, w: 100, h: 40 };
const layout: Layout = { nodes: { [A]: boxA, [B]: boxB }, edges: { [key]: { points: routeBetween(boxA, boxB, 0, RULES), label: { dx: 0, dy: -10 } } } };

afterEach(cleanup);

function setup(extra: Partial<Parameters<typeof DiagramView>[0]> = {}) {
  const onEdit = vi.fn<(edit: (l: Layout) => Layout) => void>();
  const onSelect = vi.fn();
  const onViewport = vi.fn();
  const utils = render(<DiagramView guide={ORTHOGONAL} graph={{ nodes, edges }} layout={layout} onEdit={onEdit} onSelect={onSelect} onViewport={onViewport} {...extra} />);
  return { ...utils, onEdit, onSelect, onViewport };
}

const drag = (target: Element, from: [number, number], to: [number, number]) => {
  fireEvent.pointerDown(target, { button: 0, clientX: from[0], clientY: from[1], pointerId: 1 });
  fireEvent.pointerMove(window, { clientX: (from[0] + to[0]) / 2, clientY: (from[1] + to[1]) / 2, pointerId: 1 });
  fireEvent.pointerMove(window, { clientX: to[0], clientY: to[1], pointerId: 1 });
  fireEvent.pointerUp(window, { clientX: to[0], clientY: to[1], pointerId: 1 });
};

const nodeEl = (c: Element, k: string) => c.querySelector(`g.node[data-key="${k}"]`)!;

describe("gestures (spec 0001 FR-11 – FR-13; spec 0002 FR-13, FR-16, FR-18, FR-22)", () => {
  it("node drag previews locally and commits one edit on pointer-up", () => {
    const { container, onEdit } = setup();
    fireEvent.pointerDown(nodeEl(container, A), { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 40, clientY: 30, pointerId: 1 });
    expect(nodeEl(container, A).getAttribute("transform")).toBe("translate(30 20)");
    expect(onEdit).not.toHaveBeenCalled();
    fireEvent.pointerUp(window, { clientX: 40, clientY: 30, pointerId: 1 });
    expect(onEdit).toHaveBeenCalledTimes(1);
    const result = onEdit.mock.calls[0]![0](layout);
    expect(result).toEqual(moveNode(layout, A, 30, 20, routesOf(RULES)));
    expect(invalidRoutes(result)).toEqual([]);
  });

  it("drag distances are divided by the zoom", () => {
    const { container, onEdit } = setup({ viewport: { tx: 0, ty: 0, scale: 2 } });
    drag(nodeEl(container, A), [10, 10], [70, 50]);
    expect(onEdit.mock.calls[0]![0](layout).nodes[A]).toEqual({ ...boxA, x: 30, y: 20 });
  });

  it("S15: a press on an unselected shape selects it alone; without movement nothing is edited", () => {
    const { container, onEdit, onSelect } = setup({ selection: { kind: "nodes", keys: [B] } });
    drag(nodeEl(container, A), [10, 10], [11, 10]);
    expect(onEdit).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [A] });
  });

  it("S17: movement of up to 4 px is a click, not a move", () => {
    const { container, onEdit } = setup();
    drag(nodeEl(container, A), [10, 10], [14, 14]);
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("S14/AC-16: dragging a selected shape moves the whole selection in one edit", () => {
    const { container, onEdit, onSelect } = setup({ selection: { kind: "nodes", keys: [A, B] } });
    drag(nodeEl(container, A), [10, 10], [50, 30]);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit.mock.calls[0]![0](layout)).toEqual(moveNodes(layout, [A, B], 40, 20, routesOf(RULES)));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("S1/AC-13: dragging on empty canvas draws a rubberband, selects the contained shapes and does not pan", () => {
    const { container, onSelect, onViewport } = setup();
    const bg = container.querySelector("rect.background")!;
    fireEvent.pointerDown(bg, { button: 0, clientX: -10, clientY: -10, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 150, clientY: 60, pointerId: 1 });
    expect(container.querySelector("rect.rubberband")).not.toBeNull();
    fireEvent.pointerUp(window, { clientX: 150, clientY: 60, pointerId: 1 });
    expect(container.querySelector("rect.rubberband")).toBeNull();
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [A] });
    expect(onViewport).not.toHaveBeenCalled();
  });

  it("S8: a click on empty canvas clears the selection", () => {
    const { container, onSelect } = setup({ selection: { kind: "nodes", keys: [A] } });
    drag(container.querySelector("rect.background")!, [500, 500], [500, 500]);
    expect(onSelect).toHaveBeenLastCalledWith(undefined);
  });

  it("S23/S32: Escape cancels a drag and a rubberband", () => {
    const { container, onEdit, onSelect } = setup();
    fireEvent.pointerDown(nodeEl(container, A), { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 60, clientY: 60, pointerId: 1 });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(window, { clientX: 60, clientY: 60, pointerId: 1 });
    expect(onEdit).not.toHaveBeenCalled();
    expect(nodeEl(container, A).getAttribute("transform")).toBe("translate(0 0)");
    onSelect.mockClear();
    fireEvent.pointerDown(container.querySelector("rect.background")!, { button: 0, clientX: -10, clientY: -10, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 150, clientY: 60, pointerId: 1 });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(window, { clientX: 150, clientY: 60, pointerId: 1 });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("S34: a right-button drag pans; the layout is not edited", () => {
    const { container, onViewport, onEdit } = setup();
    fireEvent.pointerDown(nodeEl(container, A), { button: 2, clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 20, clientY: 10, pointerId: 1 });
    expect(onViewport).toHaveBeenLastCalledWith({ tx: 20, ty: 10, scale: 1 });
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("the selected edge shows one handle per segment; dragging a middle one moves it sideways", () => {
    const { container, onEdit } = setup({ selection: { kind: "edge", key } });
    const handles = container.querySelectorAll(`.segment-handle`);
    expect(handles).toHaveLength(layout.edges[key]!.points.length - 1);
    drag(handles[1]!, [200, 120], [205, 150]); // horizontal segment: only dy counts
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit.mock.calls[0]![0](layout)).toEqual(moveSegment(layout, key, 1, 30, routesOf(RULES)));
  });

  it("label drag moves the label offset", () => {
    const { container, onEdit } = setup();
    drag(container.querySelector("text.edge-label")!, [0, 0], [15, -5]);
    const result = onEdit.mock.calls[0]![0](layout);
    expect(result).toEqual(moveLabel(layout, key, 15, -5));
    expect(labelPosition(result.edges[key]!)).toEqual([215, 105]);
  });

  it("X-2: clicking an edge selects it; dragging it changes nothing", () => {
    const { container, onEdit, onSelect } = setup();
    const hit = container.querySelector("path.hit")!;
    drag(hit, [150, 20], [150, 20]);
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "edge", key });
    drag(hit, [150, 20], [190, 80]);
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("spec 0023: an end handle dropped on another shape moves only that end; a click keeps the edge selected", () => {
    const { container, onEdit, onSelect } = setup({ selection: { kind: "edge", key } });
    const ends = container.querySelectorAll("circle.end-handle");
    expect(ends).toHaveLength(2);
    drag(ends[0]!, [50, 40], [350, 220]);
    expect(onEdit).toHaveBeenCalledTimes(1);
    const after = onEdit.mock.calls[0]![0](layout);
    expect(after.nodes).toEqual(layout.nodes);
    expect(Object.keys(after.edges)).toEqual([key]);
    expect(after.edges[key]!.points[0]).toEqual([100, 39]); // the round corner of A nearest to B
    expect(after.edges[key]!.points.at(-1)).toEqual(layout.edges[key]!.points.at(-1));
    drag(ends[1]!, [300, 220], [300, 220]);
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "edge", key });
  });

  it("E6: Cmd+drag on a shape does not move it and acts as Cmd+click", () => {
    const { container, onEdit, onSelect } = setup({ selection: { kind: "nodes", keys: [A] }, mac: true });
    fireEvent.pointerDown(nodeEl(container, B), { button: 0, metaKey: true, clientX: 310, clientY: 210, pointerId: 1 });
    fireEvent.pointerMove(window, { metaKey: true, clientX: 360, clientY: 250, pointerId: 1 });
    fireEvent.pointerUp(window, { metaKey: true, clientX: 360, clientY: 250, pointerId: 1 });
    expect(onEdit).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [A, B] });
  });

  it("S44: Alt+click selects the shape behind the topmost one", () => {
    const overlapping: Layout = { ...layout, nodes: { [A]: boxA, [B]: { ...boxB, x: 50, y: 10 } } };
    const { container, onSelect } = setup({ layout: overlapping });
    drag(nodeEl(container, B), [60, 20], [60, 20]);
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [B] });
    fireEvent.pointerDown(nodeEl(container, B), { button: 0, altKey: true, clientX: 60, clientY: 20, pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, altKey: true, clientX: 60, clientY: 20, pointerId: 1 });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [A] });
  });
});

describe("frame gestures (spec 0006 FR-9, FR-11)", () => {
  // F is a frame around M; X lies inside F without being a member.
  const F = "http://x#F";
  const M = "http://x#M";
  const X = "http://x#X";
  const fnodes: DiagramNode[] = [F, M, X].map((k) => ({ key: k, kind: "individual", label: k.slice(-1), iri: k, level: 1 }));
  const link: DiagramEdge = { key: edgeKey("assertion", F, "http://x#has", M), kind: "assertion", source: F, target: M, predicate: "http://x#has", label: "has", definedBy: F };
  const graph = visibleGraph({ nodes: fnodes, edges: [link] }, 4, choicesOf(1, { [F]: [M] }));
  const flayout: Layout = {
    nodes: { [F]: { x: 0, y: 0, w: 400, h: 300 }, [M]: { x: 40, y: 40, w: 80, h: 32 }, [X]: { x: 200, y: 100, w: 80, h: 32 } },
    edges: {},
    frames: [F],
  };

  function frameSetup(extra: Partial<Parameters<typeof DiagramView>[0]> = {}) {
    const onEdit = vi.fn<(edit: (l: Layout) => Layout) => void>();
    const onSelect = vi.fn();
    const utils = render(<DiagramView guide={ORTHOGONAL} graph={graph} layout={flayout} onEdit={onEdit} onSelect={onSelect} {...extra} />);
    return { ...utils, onEdit, onSelect };
  }

  it("frame drag moves members", () => {
    const { container, onEdit, onSelect } = frameSetup();
    drag(container.querySelector(`g.frame[data-key="${F}"] rect.frame-hit`)!, [0, 150], [30, 170]);
    expect(onSelect).toHaveBeenCalledWith({ kind: "nodes", keys: [F] });
    expect(onEdit).toHaveBeenCalledTimes(1);
    const result = onEdit.mock.calls[0]![0](flayout);
    expect(result.nodes[F]).toMatchObject({ x: 30, y: 20 });
    expect(result.nodes[M]).toMatchObject({ x: 70, y: 60 });
    expect(result.nodes[X]).toEqual(flayout.nodes[X]);
  });

  it("a press on the frame's label selects the owner", () => {
    const { container, onSelect } = frameSetup();
    drag(container.querySelector(`g.frame[data-key="${F}"] rect.frame-label-hit`)!, [20, 280], [20, 280]);
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [F] });
  });

  it("dragging a member grows its frame", () => {
    const { container, onEdit } = frameSetup();
    drag(nodeEl(container, M), [50, 50], [450, 50]);
    const result = onEdit.mock.calls[0]![0](flayout);
    expect(result.nodes[F]!.x + result.nodes[F]!.w).toBeGreaterThanOrEqual(result.nodes[M]!.x + result.nodes[M]!.w + 16);
    expect(result.nodes[F]).toMatchObject({ x: 0, y: 0 });
  });

  // jsdom does not hit-test, so these presses go to the frame's hit rect directly; that the
  // interior reaches it in a browser is checked by frames.test.tsx (pointer-events) and the e2e test.
  const frameHit = (c: Element) => c.querySelector(`g.frame[data-key="${F}"] rect.frame-hit`)!;

  it("a click in the empty interior selects the frame (FR-11, idea Q31)", () => {
    const { container, onSelect, onEdit } = frameSetup();
    drag(frameHit(container), [300, 250], [300, 250]);
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [F] });
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("a drag from the interior of a selected frame moves it with its members", () => {
    const { container, onEdit } = frameSetup({ selection: { kind: "nodes", keys: [F] } });
    drag(frameHit(container), [300, 250], [340, 270]);
    expect(onEdit).toHaveBeenCalledTimes(1);
    const result = onEdit.mock.calls[0]![0](flayout);
    expect(result.nodes[F]).toMatchObject({ x: 40, y: 20 });
    expect(result.nodes[M]).toMatchObject({ x: 80, y: 60 });
    expect(result.nodes[X]).toEqual(flayout.nodes[X]);
  });

  it("Alt+drag from the interior starts a rubberband; one around the frame on the canvas selects it", () => {
    const { container, onSelect, onEdit } = frameSetup();
    const alt = { button: 0, altKey: true, pointerId: 1 };
    fireEvent.pointerDown(frameHit(container), { ...alt, clientX: 30, clientY: 30 });
    fireEvent.pointerMove(window, { ...alt, clientX: 150, clientY: 90 });
    fireEvent.pointerMove(window, { ...alt, clientX: 300, clientY: 150 });
    fireEvent.pointerUp(window, { ...alt, clientX: 300, clientY: 150 });
    expect(onEdit).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "nodes", keys: expect.arrayContaining([M, X]) }));
    drag(container.querySelector("rect.background")!, [-10, -10], [420, 320]);
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [F, M, X] });
  });
});

describe("resizing frames (spec 0006 FR-10)", () => {
  const F = "http://x#F";
  const M = "http://x#M";
  const fnodes: DiagramNode[] = [F, M].map((k) => ({ key: k, kind: "individual", label: k.slice(-1), iri: k, level: 1 }));
  const link: DiagramEdge = { key: edgeKey("assertion", F, "http://x#has", M), kind: "assertion", source: F, target: M, predicate: "http://x#has", label: "has", definedBy: F };
  const graph = visibleGraph({ nodes: fnodes, edges: [link] }, 4, choicesOf(1, { [F]: [M] }));
  const flayout: Layout = { nodes: { [F]: { x: 0, y: 0, w: 400, h: 300 }, [M]: { x: 40, y: 40, w: 80, h: 32 } }, edges: {}, frames: [F] };

  function frameSetup(selection: Parameters<typeof DiagramView>[0]["selection"]) {
    const onEdit = vi.fn<(edit: (l: Layout) => Layout) => void>();
    const onSelect = vi.fn();
    const utils = render(<DiagramView guide={ORTHOGONAL} graph={graph} layout={flayout} selection={selection} onEdit={onEdit} onSelect={onSelect} />);
    return { ...utils, onEdit, onSelect };
  }
  const handle = (c: Element, h: string) => c.querySelector(`g.resize-handles[data-key="${F}"] rect[data-handle="${h}"]`)!;

  it("a selected frame shows 8 handles; an unselected one none", () => {
    expect(frameSetup(undefined).container.querySelectorAll("g.resize-handles rect")).toHaveLength(0);
    cleanup();
    const { container } = frameSetup({ kind: "nodes", keys: [F] });
    const handles = [...container.querySelectorAll(`g.resize-handles[data-key="${F}"] rect`)].map((r) => r.getAttribute("data-handle"));
    expect(handles.sort()).toEqual(["e", "n", "ne", "nw", "s", "se", "sw", "w"]);
    expect((handle(container, "se") as SVGElement).style.cursor).toBe("nwse-resize");
  });

  it("resize commits one edit", () => {
    const { container, onEdit } = frameSetup({ kind: "nodes", keys: [F] });
    fireEvent.pointerDown(handle(container, "se"), { button: 0, clientX: 400, clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 450, clientY: 340, pointerId: 1 });
    expect(container.querySelector(`g.frame[data-key="${F}"] rect.frame-box`)!.getAttribute("width")).toBe("450");
    expect(onEdit).not.toHaveBeenCalled();
    fireEvent.pointerUp(window, { clientX: 450, clientY: 340, pointerId: 1 });
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit.mock.calls[0]![0](flayout).nodes[F]).toEqual({ x: 0, y: 0, w: 450, h: 340 });
  });

  it("resizing inwards stops at the members plus padding", () => {
    const { container, onEdit } = frameSetup({ kind: "nodes", keys: [F] });
    drag(handle(container, "nw"), [0, 0], [300, 300]);
    const box = onEdit.mock.calls[0]![0](flayout).nodes[F]!;
    expect([box.x, box.y]).toEqual([40 - 16, 40 - 16]);
  });

  it("Escape cancels a resize", () => {
    const { container, onEdit } = frameSetup({ kind: "nodes", keys: [F] });
    fireEvent.pointerDown(handle(container, "e"), { button: 0, clientX: 400, clientY: 150, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 480, clientY: 150, pointerId: 1 });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(window, { clientX: 480, clientY: 150, pointerId: 1 });
    expect(onEdit).not.toHaveBeenCalled();
    expect(container.querySelector(`g.frame[data-key="${F}"] rect.frame-box`)!.getAttribute("width")).toBe("400");
  });
});

describe("text measurer", () => {
  it("falls back to an estimate where there is no canvas", async () => {
    const { canvasMeasurer } = await import("../../../src/ui/diagram/index.ts");
    expect(canvasMeasurer()("abcd", { family: "x", size: 12.5, weight: 400 })).toBe(30);
  });
});

describe("straight lines (spec 0007 FR-6, idea Q12)", () => {
  const straight = { nodes: { [A]: boxA, [B]: boxB }, edges: { [key]: { points: routeBetween(boxA, boxB, 0, STRAIGHT), label: { dx: 0, dy: -10 } } } };

  it("straight: a drag on a line selects it and changes no route", () => {
    const { container, onEdit, onSelect } = setup({ guide: VARIANT_B, layout: straight });
    drag(container.querySelector(`g.edge path.hit`)!, [200, 120], [230, 160]);
    expect(onEdit).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "edge", key });
  });

  it("straight: the selected edge has end handles but no segment handles", () => {
    const { container } = setup({ guide: VARIANT_B, layout: straight, selection: { kind: "edge", key } });
    expect(container.querySelectorAll(".segment-handle")).toHaveLength(0);
    expect(container.querySelectorAll(".end-handle")).toHaveLength(2);
  });

  it("the selection highlight and the canvas chrome come from the guide (FR-11)", () => {
    const { container } = setup({ guide: VARIANT_B, layout: straight, selection: { kind: "nodes", keys: [A] } });
    const outline = container.querySelector(`g.node[data-key="${A}"] .selection-outline`)!;
    expect([outline.getAttribute("stroke"), outline.getAttribute("stroke-width")]).toEqual([VARIANT_B.canvas.selection.color, String(VARIANT_B.canvas.selection.width)]);
    const grid = container.querySelector("pattern#ode-grid")!;
    expect(grid.getAttribute("width")).toBe(String(VARIANT_B.spacing.grid * 4));
    expect([...grid.querySelectorAll("path")].map((p) => p.getAttribute("stroke"))).toEqual([VARIANT_B.canvas.grid.minor, VARIANT_B.canvas.grid.major]);
  });

  it("node drags snap to the guide's grid", () => {
    const { container, onEdit } = setup({ guide: withGuide({ spacing: { grid: 25 } }, ORTHOGONAL) });
    drag(nodeEl(container, A), [10, 10], [41, 22]);
    const box = onEdit.mock.calls[0]![0](layout).nodes[A]!;
    expect([box.x % 25, box.y % 25]).toEqual([0, 0]);
  });
});

describe("gestures on a grid (spec 0021 FR-5, FR-10)", () => {
  async function grid(selection?: Parameters<typeof DiagramView>[0]["selection"]) {
    const read = readOntology(gridTtl(`${VIA}:r1 :via :c1 .\n`));
    if (!read.ok) throw new Error("parse");
    const graph = visibleGraph(read.graph, 1, gridOf(1));
    const placed = await autoLayout(graph, { guide: VARIANT_B, measure: measureText });
    return { graph, placed, ctx: frameContext(graph, measureText, STRAIGHT), ...setup({ guide: VARIANT_B, measure: measureText, graph, layout: placed, selection }) };
  }
  const crossing = { kind: "crossing" as const, grid: W, column: c1, row: r1 };

  it.each(["a bar", "a dot"])("dragging %s moves the whole grid by one edit", async (what) => {
    const { container, onEdit, placed, ctx } = await grid();
    drag(container.querySelector(what === "a bar" ? `g.bar[data-key="${c1}"]` : "g.crossing")!, [10, 10], [50, 40]);
    expect(onEdit).toHaveBeenCalledTimes(1);
    const result = onEdit.mock.calls[0]![0](placed);
    const [dx, dy] = [result.nodes[W]!.x - placed.nodes[W]!.x, result.nodes[W]!.y - placed.nodes[W]!.y];
    expect([dx > 0, dy > 0]).toEqual([true, true]);
    for (const k of [c1, r1]) expect(result.nodes[k]).toEqual({ ...placed.nodes[k]!, x: placed.nodes[k]!.x + dx, y: placed.nodes[k]!.y + dy });
    expect(arrangeBars(result, ctx, W)).toBe(result);
  });

  it("a click on a bar selects its individual, one on the grid its owner, one on a dot the crossing", async () => {
    const { container, onSelect, onEdit } = await grid();
    const click = (el: Element) => drag(el, [10, 10], [10, 10]);
    click(container.querySelector(`g.bar[data-key="${c1}"]`)!);
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [c1] });
    click(container.querySelector(`g.frame[data-key="${W}"] rect.frame-hit`)!);
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [W] });
    click(container.querySelector("g.crossing")!);
    expect(onSelect).toHaveBeenLastCalledWith(crossing);
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("Alt+click at a crossing selects the column behind the row", async () => {
    const { container, onSelect } = await grid();
    const at = container.querySelector("circle.dot")!;
    const [clientX, clientY] = [Number(at.getAttribute("cx")), Number(at.getAttribute("cy"))];
    fireEvent.pointerDown(at, { button: 0, clientX, clientY, altKey: true, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX, clientY, altKey: true, pointerId: 1 });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [c1] });
  });

  it("a selected dot has an outline, and nothing else has", async () => {
    const { container } = await grid(crossing);
    expect(container.querySelectorAll(".selection-outline")).toHaveLength(1);
    expect(container.querySelector("g.crossing.selected .overlay.selection-outline")).not.toBeNull();
  });
});
