// Spec 0030 FR-3, FR-5: the result of Layout Nodes as one undo step, with the new order of a grid's bars.
import { describe, expect, it } from "vitest";
import { frameContext, isSettled, layoutRules } from "../../../src/layout/index.ts";
import { DEFAULT_NODE_LAYOUT } from "@diagram-layout/diagram-editor";
import { layOutNodes, rightAngledAlgorithm } from "../../../src/ui/diagram/index.ts";
import { applyEdit, applyNodeLayout, convertToFrame, currentLayout, layoutText, openSession, redo, showLevel, undo, visibleAt, type SessionState } from "../../../src/session/index.ts";
import { isRightAngled } from "../../../src/model/index.ts";
import { c1, c2, C, G, individual, r1, r3, R, VIA, W } from "../../support/grids.ts";
import { bars, makeGreyGrid, openGrid } from "./grid-helpers.ts";
import { A, openAt, options, X } from "./frame-helpers.ts";

const place = (s: SessionState, more: Partial<typeof DEFAULT_NODE_LAYOUT> = {}) =>
  layOutNodes({ graph: visibleAt(s), layout: currentLayout(s), look: options, options: { ...DEFAULT_NODE_LAYOUT, ...more }, routing: { algorithm: rightAngledAlgorithm() }, pane: { w: 1000, h: 800 } });

function checkRoutes(s: SessionState) {
  const graph = visibleAt(s);
  const ctx = frameContext(graph, options.measure, layoutRules(options.guide));
  for (const [key] of Object.entries(currentLayout(s).edges)) expect(isSettled(currentLayout(s), key, ctx), key).toBe(true);
}

describe("Layout Nodes on a level", () => {
  it("AC-3: one undo step with right-angled arrows; saved and opened again it is the same", async () => {
    const before = await openAt(1);
    const after = applyNodeLayout(before, before, await place(before), options)!;
    for (const route of Object.values(currentLayout(after).edges)) {
      expect(route.bends).toBe("rounded");
      expect(isRightAngled(route.points)).toBe(true);
    }
    checkRoutes(after);
    expect(currentLayout(undo(after, options))).toBe(currentLayout(before));
    expect(currentLayout(redo(undo(after, options), options))).toEqual(currentLayout(after));
    const text = layoutText(after);
    const again = await openSession({ path: "x.owl.ttl", text: after.text, files: { 1: text } }, options);
    expect(layoutText(again)).toBe(text);
  });

  it("AC-7: a new frame leaves its right-angled arrows right-angled", async () => {
    const before = await openAt(1);
    const after = convertToFrame(applyNodeLayout(before, before, await place(before), options)!, A, options);
    const routes = Object.entries(currentLayout(after).edges);
    expect(routes.length).toBeGreaterThan(0);
    for (const [key, route] of routes) if (route.bends) expect(isRightAngled(route.points), key).toBe(true);
    expect(routes.some(([, { bends }]) => bends === "rounded")).toBe(true);
  });

  it("AC-9: the result is dropped if the diagram changed meanwhile", async () => {
    const before = await openAt(1);
    const result = await place(before);
    const edited = applyEdit(before, (layout) => ({ ...layout, nodes: { ...layout.nodes, [X]: { ...layout.nodes[X]!, x: 999 } } }));
    expect(applyNodeLayout(edited, before, result, options)).toBeUndefined();
    expect(applyNodeLayout(await showLevel(before, 2, options), before, result, options)).toBeUndefined();
  });
});

describe("grids", () => {
  // Arrows that ask for another order: p left of everything goes to the last row, q to the first column.
  const more = VIA + individual("p") + individual("q") + `:c2 :via :p . :r3 :hosts :p . :c1 :via :q . :r1 :hosts :q .\n`;
  const swapped = (s: SessionState, { layout }: Awaited<ReturnType<typeof place>>) => {
    const [columns, rows] = bars(s)!.map((keys) => keys.map((key) => G + key)) as [string[], string[]];
    return { layout, orders: [{ owner: W, columns: [...columns].reverse(), rows }] };
  };

  it("AC-5: a new order is stored for a grid of this level and undone with the layout", async () => {
    const before = makeGreyGrid(await openGrid(1, more));
    const old = bars(before)!;
    const after = applyNodeLayout(before, before, swapped(before, await place(before)), options)!;
    expect(bars(after)).toEqual([[...old[0]].reverse(), old[1]]);
    checkRoutes(after);
    const { nodes } = currentLayout(after);
    expect(nodes[c1]!.x > nodes[c2]!.x).toBe(old[0].indexOf("c1") < old[0].indexOf("c2"));
    const undone = undo(after, options);
    expect(bars(undone)).toEqual(old);
    expect(currentLayout(undone)).toEqual(currentLayout(before));
    expect(currentLayout(redo(undone, options))).toEqual(currentLayout(after));
  });

  it("AC-5: a grid made at another level keeps its order, and its arrows end at its bars", async () => {
    const before = await showLevel(makeGreyGrid(await openGrid(1, more)), 2, options);
    const old = bars(before)!;
    const after = applyNodeLayout(before, before, swapped(before, await place(before)), options)!;
    expect(bars(after)).toEqual(old);
    expect(after.frames).toBe(before.frames);
    checkRoutes(after);
  });

  it("AC-5: Re-layout gives a valid layout with the order that it reports", async () => {
    const before = makeGreyGrid(await openGrid(1, more));
    const result = await place(before, { grids: "relayout", frames: "relayout" });
    const after = applyNodeLayout(before, before, result, options)!;
    checkRoutes(after);
    for (const key of [C, R, r1, r3]) if (currentLayout(before).nodes[key]) expect(currentLayout(after).nodes[key]).toBeDefined();
    for (const { columns, rows } of result.orders) expect(bars(after)).toEqual([columns, rows].map((keys) => keys.map((key) => key.replace(G, ""))));
  });
});
