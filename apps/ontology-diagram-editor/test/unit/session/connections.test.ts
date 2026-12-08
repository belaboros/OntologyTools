// Spec 0023 FR-9 to FR-12 (AC-9 to AC-12): placed ends of arrows in the session: the reset with its button, undo
// and redo, auto-layout, and the other levels.
import { describe, expect, it } from "vitest";
import { serializeLayout } from "../../../src/codec/index.ts";
import { frameContext, layoutRules, moveEnd } from "../../../src/layout/index.ts";
import {
  applyEdit,
  autoLayoutSession,
  canRedo,
  canUndo,
  connectionPanel,
  currentLayout,
  isUnsaved,
  layoutText,
  openSession,
  redo,
  resetConnections,
  select,
  showLevel,
  undo,
  unsavedLevels,
  visibleAt,
  type EdgeRoute,
  type Layout,
  type LoadOptions,
  type PlacedEnd,
  type SessionState,
} from "../../../src/session/index.ts";
import { ORTHOGONAL, VARIANT_B } from "../../support/guide.ts";
import { A, B, C, LONE, ttl, X } from "./frame-helpers.ts";
import { measure } from "./helpers.ts";

const SUB = "http://www.w3.org/2000/01/rdf-schema#subClassOf";
const BA = `subclass ${B} ${SUB} ${A}`;
const CA = `subclass ${C} ${SUB} ${A}`;
const label = { dx: 7, dy: -9 };
const at = (x: number, y: number) => ({ x, y, w: 120, h: 50 });
const nodes = { [A]: at(400, 0), [B]: at(0, 300), [C]: at(400, 300), [X]: at(800, 300), [LONE]: at(800, 0) };
const SHAPES: [string, LoadOptions][] = [["straight", { guide: VARIANT_B, measure }], ["orthogonal", { guide: ORTHOGONAL, measure }]];

const open = (layout: Layout, options: LoadOptions) => openSession({ path: "x.owl.ttl", text: ttl, files: { 1: serializeLayout(layout) } }, options);
const route = (s: SessionState, key = BA): EdgeRoute => currentLayout(s).edges[key]!;

function place(s: SessionState, which: "source" | "target", to: PlacedEnd, { guide }: LoadOptions, key = BA): SessionState {
  const ctx = frameContext(visibleAt(s), measure, layoutRules(guide));
  return applyEdit(s, (l) => moveEnd(l, key, which, to, ctx));
}

/** Level 1 from fixed boxes, saved, with the arrow from B to A selected. */
async function start(options: LoadOptions, edges: Layout["edges"] = {}): Promise<SessionState> {
  const first = await open({ nodes, edges }, options);
  return select(await open(currentLayout(first), options), { kind: "edge", key: BA });
}

function placeBoth(s: SessionState, options: LoadOptions): SessionState {
  return place(place(s, "source", { side: "left", at: 0.25 }, options), "target", { side: "top", at: 0.75 }, options);
}

describe.each(SHAPES)("placed ends in the session, %s lines", (_, options) => {
  it("AC-9: a reset gives the route of an untouched arrow, keeps the label offset and disables the button", async () => {
    let s = await start(options);
    const untouched = route(s).points;
    s = applyEdit(s, (l) => ({ ...l, edges: { ...l.edges, [BA]: { ...l.edges[BA]!, label } } }));
    expect(connectionPanel(s)).toEqual({ key: BA, canReset: false });
    s = placeBoth(s, options);
    expect(route(s).points).not.toEqual(untouched);
    expect(connectionPanel(s)).toEqual({ key: BA, canReset: true });
    s = resetConnections(s, BA, options);
    expect(route(s)).toEqual({ points: untouched, label });
    expect(connectionPanel(s)).toEqual({ key: BA, canReset: false });
  });

  it("one placed end is enough for a reset", async () => {
    const s = await start(options);
    const placed = place(s, "target", { side: "right", at: 0.5 }, options);
    expect(connectionPanel(placed)?.canReset).toBe(true);
    expect(currentLayout(resetConnections(placed, BA, options))).toEqual(currentLayout(s));
  });

  it("a reset without a placed end, or of an arrow that is not drawn, changes nothing", async () => {
    const s = await start(options);
    expect(resetConnections(s, BA, options)).toBe(s);
    expect(resetConnections(s, "subclass gone gone", options)).toBe(s);
  });

  it("AC-10: auto-layout and undo", async () => {
    const before = place(placeBoth(await start(options), options), "source", { side: "bottom", at: 0.1 }, options, CA);
    const after = await autoLayoutSession(before, options);
    expect(Object.values(currentLayout(after).edges).filter((e) => e.placed)).toEqual([]);
    const undone = undo(after, options);
    expect(currentLayout(undone)).toEqual(currentLayout(before));
    expect(route(undone).placed).toEqual({ source: { side: "left", at: 0.25 }, target: { side: "top", at: 0.75 } });
    expect(currentLayout(redo(undone, options))).toEqual(currentLayout(after));
  });

  it("AC-11: drag, reset, undo twice, redo twice", async () => {
    const opened = await start(options);
    expect(isUnsaved(opened)).toBe(false);
    const dragged = place(opened, "source", { side: "bottom", at: 0.25 }, options);
    expect(isUnsaved(dragged)).toBe(true);
    const reset = resetConnections(dragged, BA, options);
    const back = undo(reset, options);
    expect(currentLayout(back)).toEqual(currentLayout(dragged));
    const first = undo(back, options);
    expect(currentLayout(first)).toEqual(currentLayout(opened));
    expect([canUndo(first), isUnsaved(first)]).toEqual([false, false]);
    const again = redo(first, options);
    expect(currentLayout(again)).toEqual(currentLayout(dragged));
    const last = redo(again, options);
    expect(currentLayout(last)).toEqual(currentLayout(reset));
    expect(canRedo(last)).toBe(false);
  });

  it("AC-12: other levels keep their layout and are not unsaved", async () => {
    const one = await start(options);
    const files = { 1: layoutText(one, 1), 2: layoutText(await showLevel(one, 2, options), 2) };
    const s = await showLevel(await openSession({ path: "x.owl.ttl", text: ttl, files }, options), 2, options);
    const after = placeBoth(s, options);
    expect(route(after).placed).toBeDefined();
    expect(after.levels[1]).toBe(s.levels[1]);
    expect(unsavedLevels(after)).toEqual([2]);
  });

  it("FR-12: a level without a layout file starts with the placed ends of the copied level", async () => {
    const saved = currentLayout(placeBoth(await start(options), options));
    const two = await showLevel(await open(saved, options), 2, options);
    expect(two.level).toBe(2);
    expect(route(two).placed).toEqual({ source: { side: "left", at: 0.25 }, target: { side: "top", at: 0.75 } });
  });
});

describe("connectionPanel and bends", () => {
  const options: LoadOptions = { guide: VARIANT_B, measure };

  it("AC-9: a straight arrow keeps its bend point", async () => {
    const s = await start(options, { [BA]: { points: [[60, 300], [200, 150], [400, 25]], label } });
    expect(route(s).points[1]).toEqual([200, 150]);
    const after = resetConnections(placeBoth(s, options), BA, options);
    expect(route(after).points).toHaveLength(3);
    expect(route(after).points[1]).toEqual([200, 150]);
    expect(route(after).placed).toBeUndefined();
    expect(route(after).label).toEqual(label);
  });

  it("only a selected arrow has the section", async () => {
    const s = await start(options);
    expect(connectionPanel(select(s, { kind: "nodes", keys: [A] }))).toBeUndefined();
    expect(connectionPanel(select(s, { kind: "ontology" }))).toBeUndefined();
    expect(connectionPanel(select(s, undefined))).toBeUndefined();
    expect(connectionPanel(select(s, { kind: "edge", key: "subclass gone gone" }))).toBeUndefined();
  });
});
