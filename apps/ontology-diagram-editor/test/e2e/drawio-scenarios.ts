// Spec 0002 AC-24 / AC-25: the scenario table of docs/specs/0002-…/drawio-reference.md (S1 - S44,
// E1 - E8) as executable rows. Each row's id matches the table; its `run` replays the gesture in the
// app and checks the "Expected in the app" column (selection, viewport, positions).
//
// Diagram (fixture parity.owl.ttl, level-1 layout written by `writeLayout`): A, B, C in a row; D and
// E overlapping each other below B; edges A->B and A->C; H is hidden at level 1 but has a stale
// box in the file. D sits 3 px off the grid so a guide to it is distinguishable from the grid.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { box, expect, geometry, type Geometry } from "./support.ts";

export const PNS = "http://example.org/parity#";
export const FILE = "parity.owl.ttl";
type Name = "A" | "B" | "C" | "D" | "E";
const NAMES: Name[] = ["A", "B", "C", "D", "E"];
const POSITIONS: Record<Name | "H", [number, number]> = {
  A: [100, 100],
  B: [400, 100],
  C: [726, 100],
  D: [380, 263],
  E: [440, 283],
  H: [100, 503],
};

export function writeLayout(root: string): void {
  const nodes: Record<string, { x: number; y: number; w: number; h: number }> = {};
  for (const [name, [x, y]] of Object.entries(POSITIONS)) nodes[PNS + name] = { x, y, w: 100, h: 40 };
  const text = JSON.stringify({ format: "ontology-diagram-editor/layout", version: 1, nodes, edges: {} }, null, 2);
  writeFileSync(join(root, `${FILE}.L1.json`), text + "\n");
}

type Point = { x: number; y: number };
type Key = "Shift" | "Alt" | "ControlOrMeta" | "Control" | " ";

export interface DragOptions {
  /** Held from before the press. */
  mods?: Key[];
  /** Pressed once the drag has started. */
  later?: Key[];
  button?: "left" | "right" | "middle";
  /** Pressed before the release (e.g. Escape). */
  beforeUp?: string;
  /** Milliseconds to hold at the end before releasing. */
  hold?: number;
}

export class Harness {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  geo(): Promise<Geometry> {
    return geometry(this.page);
  }

  async node(name: Name) {
    return (await this.geo()).nodes[PNS + name]!;
  }

  /** Screen point of a world point. */
  screen(x: number, y: number): Promise<Point> {
    return this.page.evaluate(
      ([wx, wy]) => {
        const svg = document.querySelector("svg.diagram")!.getBoundingClientRect();
        const t = document.querySelector("g.viewport")!.getAttribute("transform")!;
        const [tx, ty, s] = /translate\((-?[\d.]+) (-?[\d.]+)\) scale\(([\d.]+)\)/.exec(t)!.slice(1).map(Number) as [number, number, number];
        return { x: svg.left + tx + wx * s, y: svg.top + ty + wy * s };
      },
      [x, y] as const,
    );
  }

  async centre(name: Name): Promise<Point> {
    const b = await this.node(name);
    return this.screen(b.x + b.w / 2, b.y + b.h / 2);
  }

  /** An empty point of the canvas, below all shapes. */
  empty(): Promise<Point> {
    return this.screen(250, 420);
  }

  async selected(): Promise<string[]> {
    const keys = await this.page.locator("g.node.selected").evaluateAll((gs) => gs.map((g) => g.getAttribute("data-key")!));
    return keys.map((k) => k.slice(PNS.length)).sort();
  }

  async expectSelected(...names: Name[]): Promise<void> {
    await expect.poll(() => this.selected()).toEqual([...names].sort());
  }

  transform(): Promise<string | null> {
    return this.page.locator("g.viewport").getAttribute("transform");
  }

  async scale(): Promise<number> {
    return Number(/scale\(([\d.]+)\)/.exec((await this.transform())!)![1]);
  }

  async down(keys: Key[] = []) {
    for (const k of keys) await this.page.keyboard.down(k);
  }

  async up(keys: Key[] = []) {
    for (const k of [...keys].reverse()) await this.page.keyboard.up(k);
  }

  async click(at: Point, mods: Key[] = []): Promise<void> {
    await this.down(mods);
    await this.page.mouse.click(at.x, at.y);
    await this.up(mods);
  }

  async drag(from: Point, to: Point, o: DragOptions = {}): Promise<void> {
    const { mouse } = this.page;
    const button = o.button ?? "left";
    await mouse.move(from.x, from.y);
    await this.down(o.mods);
    await mouse.down({ button });
    await mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
    await this.down(o.later);
    await mouse.move(to.x, to.y, { steps: 3 });
    if (o.hold) await this.page.waitForTimeout(o.hold);
    if (o.beforeUp) await this.page.keyboard.press(o.beforeUp);
    await mouse.up({ button });
    await this.up(o.later);
    await this.up(o.mods);
  }

  async dragBy(name: Name, dx: number, dy: number, o: DragOptions = {}): Promise<void> {
    const c = await this.centre(name);
    await this.drag(c, { x: c.x + dx, y: c.y + dy }, o);
  }

  /** A rubberband around world rectangle corners. */
  async band(x1: number, y1: number, x2: number, y2: number, o: DragOptions = {}): Promise<void> {
    await this.drag(await this.screen(x1, y1), await this.screen(x2, y2), o);
  }

  async around(...names: Name[]): Promise<[number, number, number, number]> {
    const g = await this.geo();
    const boxes = names.map((n) => g.nodes[PNS + n]!);
    return [Math.min(...boxes.map((b) => b.x)) - 15, Math.min(...boxes.map((b) => b.y)) - 15, Math.max(...boxes.map((b) => b.x + b.w)) + 15, Math.max(...boxes.map((b) => b.y + b.h)) + 15];
  }

  /** Selects exactly these shapes: a click on the first, Shift+click on the others; none: a click on empty canvas. */
  async select(...names: Name[]): Promise<void> {
    if (!names.length) await this.click(await this.empty());
    for (const [i, n] of names.entries()) await this.click(await this.centre(n), i ? ["Shift"] : []);
    await this.expectSelected(...names);
  }

  async wheel(init: { deltaX?: number; deltaY: number; ctrlKey?: boolean; wheelDeltaX?: number; wheelDeltaY?: number }, at?: Point): Promise<void> {
    const p = at ?? (await this.centre("B"));
    await this.page.evaluate(
      ([x, y, i]) => {
        const e = new WheelEvent("wheel", { deltaX: i.deltaX ?? 0, deltaY: i.deltaY, deltaMode: 0, ctrlKey: i.ctrlKey ?? false, clientX: x, clientY: y, bubbles: true, cancelable: true });
        if (i.wheelDeltaX !== undefined) Object.defineProperty(e, "wheelDeltaX", { value: i.wheelDeltaX });
        if (i.wheelDeltaY !== undefined) Object.defineProperty(e, "wheelDeltaY", { value: i.wheelDeltaY });
        document.querySelector("svg.diagram")!.dispatchEvent(e);
      },
      [p.x, p.y, init] as const,
    );
  }

  /** A trackpad scroll as Chromium reports it (legacy wheelDelta, an integer, 3x the pixel delta on macOS, 1x on Windows). */
  async trackpad(dx: number, dy: number): Promise<void> {
    const ratio = await this.page.evaluate(() => (/Mac OS X|Macintosh/.test(navigator.userAgent) ? 3 : 1));
    await this.wheel({ deltaX: dx, deltaY: dy, wheelDeltaX: Math.trunc(-ratio * dx), wheelDeltaY: Math.trunc(-ratio * dy) });
  }

  /** Every shape's box and every route, to compare "nothing changed". */
  async snapshot(): Promise<string> {
    const g = await this.geo();
    return JSON.stringify({ nodes: g.nodes, edges: g.edges });
  }
}

export interface Scenario {
  id: string;
  title: string;
  /** Rows that only hold on macOS key conventions. */
  macOnly?: boolean;
  run: (h: Harness) => Promise<void>;
}

const moved = async (h: Harness, before: Geometry, name: Name): Promise<[number, number]> => {
  const now = await h.node(name);
  const was = before.nodes[PNS + name]!;
  return [now.x - was.x, now.y - was.y];
};

async function expectMoved(h: Harness, before: Geometry, expected: Partial<Record<Name, [number, number]>>): Promise<void> {
  for (const n of NAMES) expect(await moved(h, before, n), n).toEqual(expected[n] ?? [0, 0]);
}

/** Grid or guide snapping moves a drop by at most this much (world units). */
const SNAP_SLACK = 10;

/** The named shapes moved by one shared offset within SNAP_SLACK of (dx, dy); all others stayed. */
async function expectGroupMoved(h: Harness, before: Geometry, names: Name[], dx: number, dy: number): Promise<[number, number]> {
  const [ox, oy] = await moved(h, before, names[0]!);
  expect(Math.abs(ox - dx), `x offset ${ox}`).toBeLessThanOrEqual(SNAP_SLACK);
  expect(Math.abs(oy - dy), `y offset ${oy}`).toBeLessThanOrEqual(SNAP_SLACK);
  const expected: Partial<Record<Name, [number, number]>> = {};
  for (const n of names) expected[n] = [ox, oy];
  await expectMoved(h, before, expected);
  return [ox, oy];
}

const onBorder = ([x, y]: [number, number], b: { x: number; y: number; w: number; h: number }) =>
  ((x === b.x || x === b.x + b.w) && y >= b.y && y <= b.y + b.h) || ((y === b.y || y === b.y + b.h) && x >= b.x && x <= b.x + b.w);

const edgeKey = (from: Name, prop: string, to: Name) => `property ${PNS}${from} ${PNS}${prop} ${PNS}${to}`;

export const SCENARIOS: Scenario[] = [
  {
    id: "S1",
    title: "rubberband around A and B selects them (no edge, X-1); the view does not move",
    run: async (h) => {
      const t = await h.transform();
      await h.band(...(await h.around("A", "B")));
      await h.expectSelected("A", "B");
      await expect(h.page.locator("g.edge.selected")).toHaveCount(0);
      expect(await h.transform()).toBe(t);
    },
  },
  {
    id: "S2",
    title: "a plain rubberband replaces the selection",
    run: async (h) => {
      await h.select("A");
      await h.band(...(await h.around("B", "C")));
      await h.expectSelected("B", "C");
    },
  },
  {
    id: "S3",
    title: "Shift+rubberband toggles the caught shapes",
    run: async (h) => {
      await h.select("A", "B");
      await h.band(...(await h.around("B", "C")), { mods: ["Shift"] });
      await h.expectSelected("A", "C");
    },
  },
  {
    id: "S4",
    title: "Cmd/Ctrl+rubberband toggles the caught shapes",
    run: async (h) => {
      await h.select("A");
      await h.band(...(await h.around("B")), { mods: ["ControlOrMeta"] });
      await h.expectSelected("A", "B");
    },
  },
  {
    id: "S5",
    title: "a rubberband covering only part of D does not select it",
    run: async (h) => {
      const d = await h.node("D");
      await h.band(d.x - 20, d.y - 20, d.x + 20, d.y + d.h + 20);
      await h.expectSelected();
    },
  },
  {
    id: "S6",
    title: "Alt+rubberband covering part of D selects it",
    run: async (h) => {
      const d = await h.node("D");
      await h.band(d.x - 20, d.y - 20, d.x + 20, d.y + d.h + 20, { mods: ["Alt"] });
      await h.expectSelected("D");
    },
  },
  {
    id: "S7",
    title: "Alt+drag starting on A draws a rubberband instead of moving A",
    run: async (h) => {
      const before = await h.geo();
      const a = await h.node("A");
      const from = await h.centre("A");
      await h.drag(from, await h.screen(a.x - 30, a.y - 30), { mods: ["Alt"] });
      await expectMoved(h, before, {});
      await h.expectSelected("A");
    },
  },
  {
    id: "S8",
    title: "a click on empty canvas clears the selection",
    run: async (h) => {
      await h.select("A", "B");
      await h.click(await h.empty());
      await h.expectSelected();
    },
  },
  {
    id: "S9",
    title: "Shift+click on empty canvas keeps the selection",
    run: async (h) => {
      await h.select("A", "B");
      await h.click(await h.empty(), ["Shift"]);
      await h.expectSelected("A", "B");
    },
  },
  {
    id: "S10",
    title: "a click on B selects only B",
    run: async (h) => {
      await h.select("A");
      await h.click(await h.centre("B"));
      await h.expectSelected("B");
    },
  },
  {
    id: "S11",
    title: "Shift+click toggles B in and out",
    run: async (h) => {
      await h.select("A");
      await h.click(await h.centre("B"), ["Shift"]);
      await h.expectSelected("A", "B");
      await h.click(await h.centre("B"), ["Shift"]);
      await h.expectSelected("A");
    },
  },
  {
    id: "S12",
    title: "Cmd/Ctrl+click toggles B in and out",
    run: async (h) => {
      await h.select("A");
      await h.click(await h.centre("B"), ["ControlOrMeta"]);
      await h.expectSelected("A", "B");
      await h.click(await h.centre("B"), ["ControlOrMeta"]);
      await h.expectSelected("A");
    },
  },
  {
    id: "S13",
    title: "a click on a selected shape selects it alone",
    run: async (h) => {
      await h.select("A", "B");
      await h.click(await h.centre("A"));
      await h.expectSelected("A");
    },
  },
  {
    id: "S14",
    title: "dragging A with A and B selected moves both; A->B moves with them, A->C stays attached",
    run: async (h) => {
      await h.select("A", "B");
      const before = await h.geo();
      await h.dragBy("A", 40, 0);
      const [ox, oy] = await expectGroupMoved(h, before, ["A", "B"], 40, 0);
      const after = await h.geo();
      const ab = edgeKey("A", "ab", "B");
      expect(after.edges[ab]!.points).toEqual(before.edges[ab]!.points.map(([x, y]) => [x + ox, y + oy]));
      const ac = after.edges[edgeKey("A", "ac", "C")]!.points;
      expect(onBorder(ac[0]!, after.nodes[PNS + "A"]!) && onBorder(ac.at(-1)!, after.nodes[PNS + "C"]!)).toBe(true);
    },
  },
  {
    id: "S15",
    title: "dragging the unselected C selects it alone and moves only C",
    run: async (h) => {
      await h.select("A", "B");
      const before = await h.geo();
      await h.dragBy("C", 0, 40);
      await h.expectSelected("C");
      await expectGroupMoved(h, before, ["C"], 0, 40);
    },
  },
  {
    id: "S16",
    title: "Shift+drag on the unselected C adds it and moves both",
    run: async (h) => {
      await h.select("A");
      const before = await h.geo();
      await h.dragBy("C", 0, 40, { mods: ["Shift"] });
      await h.expectSelected("A", "C");
      await expectGroupMoved(h, before, ["A", "C"], 0, 40);
    },
  },
  {
    id: "S17",
    title: "a 3 px drag does not move",
    run: async (h) => {
      await h.select("A");
      const before = await h.geo();
      await h.dragBy("A", 3, 3);
      await expectMoved(h, before, {});
      await h.expectSelected("A");
    },
  },
  {
    id: "S18",
    title: "a drop off the grid lands on the grid",
    run: async (h) => {
      await h.select("A");
      await h.dragBy("A", 37, 12);
      const a = await h.node("A");
      expect([a.x % 10, a.y % 10]).toEqual([0, 0]);
      expect([a.x, a.y]).toEqual([140, 110]);
    },
  },
  {
    id: "S19",
    title: "with Alt the shape lands exactly",
    run: async (h) => {
      await h.select("A");
      const before = await h.geo();
      await h.dragBy("A", 37, 12, { later: ["Alt"] });
      await expectMoved(h, before, { A: [37, 12] });
    },
  },
  {
    id: "S20",
    title: "Shift locks the move to one axis",
    run: async (h) => {
      await h.select("A");
      const before = await h.geo();
      await h.dragBy("A", 50, 12, { mods: ["Shift"] });
      await expectMoved(h, before, { A: [50, 0] });
    },
  },
  {
    id: "S21",
    title: "dragged level with D, A snaps to D's top and a guide is shown; a hidden shape gives none",
    run: async (h) => {
      await h.select("A");
      const d = await h.node("D");
      const a = await h.node("A");
      const from = await h.centre("A");
      const { mouse } = h.page;
      await mouse.move(from.x, from.y);
      await mouse.down();
      await mouse.move(from.x, from.y + (d.y + 2 - a.y), { steps: 5 });
      await expect.poll(() => h.page.locator("line.guide").count()).toBeGreaterThan(0); // a 0-height line never counts as "visible"
      await mouse.up();
      expect((await h.node("A")).y).toBe(d.y);
      await h.dragBy("A", 0, 502 - d.y); // drop at 502: the grid gives 500; H's stale box at y 503 is not drawn at level 1
      expect((await h.node("A")).y).toBe(500);
    },
  },
  {
    id: "S22",
    title: "between A and C with equal gaps, B snaps to the equal spacing and its guides are shown",
    run: async (h) => {
      await h.select("B");
      const [a, b, c] = [await h.node("A"), await h.node("B"), await h.node("C")];
      const target = Math.round((a.x + a.w + c.x - b.w) / 2);
      const from = await h.centre("B");
      const { mouse } = h.page;
      await mouse.move(from.x, from.y);
      await mouse.down();
      await mouse.move(from.x + (target + 2 - b.x), from.y, { steps: 5 });
      await expect.poll(() => h.page.locator("line.guide").count()).toBeGreaterThanOrEqual(2); // two spacing guides (+ the row's alignment)
      await mouse.up();
      expect((await h.node("B")).x).toBe(target);
    },
  },
  {
    id: "S23",
    title: "Escape during a drag cancels it",
    run: async (h) => {
      await h.select("A");
      const before = await h.geo();
      await h.dragBy("A", 60, 60, { beforeUp: "Escape" });
      await expectMoved(h, before, {});
    },
  },
  {
    id: "S24",
    title: "holding a dragged shape at the diagram's edge auto-scrolls",
    run: async (h) => {
      await h.select("C");
      const t = await h.transform();
      const svg = await box(h.page.locator("svg.diagram"));
      await h.drag(await h.centre("C"), { x: svg.x + svg.width - 3, y: svg.y + svg.height / 2 }, { hold: 400 });
      expect(await h.transform()).not.toBe(t);
    },
  },
  {
    id: "S25",
    title: "Arrow Right moves the selection 1 px; one undo step",
    run: async (h) => {
      await h.select("A", "B");
      const before = await h.geo();
      await h.page.keyboard.press("ArrowRight");
      await expectMoved(h, before, { A: [1, 0], B: [1, 0] });
      await h.page.keyboard.press("ControlOrMeta+z");
      await expectMoved(h, before, {});
    },
  },
  {
    id: "S26",
    title: "Shift+Arrow Right moves the selection 10 px",
    run: async (h) => {
      await h.select("A", "B");
      const before = await h.geo();
      await h.page.keyboard.press("Shift+ArrowRight");
      await expectMoved(h, before, { A: [10, 0], B: [10, 0] });
    },
  },
  {
    id: "S27",
    title: "Alt+Arrow Right selects the nearest shape to the right",
    run: async (h) => {
      await h.select("A");
      await h.page.keyboard.press("Alt+ArrowRight");
      await h.expectSelected("B");
    },
  },
  {
    id: "S28",
    title: "Shift+Arrow Right without a selection moves nothing",
    run: async (h) => {
      await h.select();
      const before = await h.geo();
      await h.page.keyboard.press("Shift+ArrowRight");
      await expectMoved(h, before, {});
    },
  },
  {
    id: "S29",
    title: "Cmd/Ctrl+A selects every visible shape and no edge (X-1)",
    run: async (h) => {
      await h.select("A");
      await h.page.keyboard.press("ControlOrMeta+a");
      await h.expectSelected(...NAMES);
      await expect(h.page.locator("g.edge.selected")).toHaveCount(0);
    },
  },
  {
    id: "S30",
    title: "Cmd/Ctrl+Shift+A clears the selection",
    run: async (h) => {
      await h.select("A", "B");
      await h.page.keyboard.press("ControlOrMeta+Shift+a");
      await h.expectSelected();
    },
  },
  {
    id: "S31",
    title: "Escape clears the selection",
    run: async (h) => {
      await h.select("A", "B");
      await h.page.keyboard.press("Escape");
      await h.expectSelected();
    },
  },
  {
    id: "S32",
    title: "Escape during a rubberband cancels it",
    run: async (h) => {
      await h.select("A");
      await h.band(...(await h.around("B", "C")), { beforeUp: "Escape" });
      await h.expectSelected("A");
    },
  },
  {
    id: "S33",
    title: "Space+drag on a shape pans; nothing moves",
    run: async (h) => {
      await h.select("A");
      const before = await h.geo();
      const t = await h.transform();
      await h.dragBy("A", 60, 30, { mods: [" "] });
      expect(await h.transform()).not.toBe(t);
      await expectMoved(h, before, {});
    },
  },
  {
    id: "S34",
    title: "a right-button drag pans",
    run: async (h) => {
      const t = await h.transform();
      const e = await h.empty();
      await h.drag(e, { x: e.x + 60, y: e.y - 30 }, { button: "right" });
      expect(await h.transform()).not.toBe(t);
    },
  },
  {
    id: "S35",
    title: "a middle-button drag pans",
    run: async (h) => {
      const t = await h.transform();
      const e = await h.empty();
      await h.drag(e, { x: e.x + 60, y: e.y - 30 }, { button: "middle" });
      expect(await h.transform()).not.toBe(t);
    },
  },
  {
    id: "S36",
    title: "Ctrl+left drag on empty canvas pans (macOS)",
    macOnly: true,
    run: async (h) => {
      const t = await h.transform();
      const e = await h.empty();
      await h.drag(e, { x: e.x + 60, y: e.y - 30 }, { mods: ["Control"] });
      expect(await h.transform()).not.toBe(t);
    },
  },
  {
    id: "S37",
    title: "Alt+Shift+drag from empty canvas moves the selection",
    run: async (h) => {
      await h.select("A", "B");
      const before = await h.geo();
      const e = await h.empty();
      await h.drag(e, { x: e.x + 40, y: e.y + 20 }, { mods: ["Alt", "Shift"] });
      await expectGroupMoved(h, before, ["A", "B"], 40, 20);
    },
  },
  {
    id: "S38",
    title: "a two-finger trackpad scroll pans",
    run: async (h) => {
      const [t, s] = [await h.transform(), await h.scale()];
      await h.trackpad(0, 40.5);
      expect(await h.transform()).not.toBe(t);
      expect(await h.scale()).toBe(s);
    },
  },
  {
    id: "S39",
    title: "a plain mouse wheel zooms one step (Chrome; on Safari, where draw.io cannot tell a mouse from a trackpad, it scrolls)",
    run: async (h) => {
      const [t, s] = [await h.transform(), await h.scale()];
      const c = await h.centre("B");
      await h.page.mouse.move(c.x, c.y);
      await h.page.mouse.wheel(0, -100);
      if (h.page.context().browser()?.browserType().name() === "webkit") {
        await expect.poll(() => h.transform()).not.toBe(t);
        expect(await h.scale()).toBe(s);
      } else await expect.poll(() => h.scale()).toBeCloseTo(s * 1.2, 3);
    },
  },
  {
    id: "S40",
    title: "Alt+wheel scrolls without zooming",
    run: async (h) => {
      const [t, s] = [await h.transform(), await h.scale()];
      const c = await h.centre("B");
      await h.page.mouse.move(c.x, c.y);
      await h.page.keyboard.down("Alt");
      await h.page.mouse.wheel(0, 100);
      await h.page.keyboard.up("Alt");
      await expect.poll(() => h.transform()).not.toBe(t);
      expect(await h.scale()).toBe(s);
    },
  },
  {
    id: "S41",
    title: "Cmd/Ctrl+wheel zooms at the cursor",
    run: async (h) => {
      const s = await h.scale();
      const c = await h.centre("B");
      await h.page.mouse.move(c.x, c.y);
      await h.page.keyboard.down("ControlOrMeta");
      await h.page.mouse.wheel(0, -100);
      await h.page.keyboard.up("ControlOrMeta");
      await expect.poll(() => h.scale()).toBeGreaterThan(s);
      const after = await h.centre("B");
      expect(Math.abs(after.x - c.x)).toBeLessThan(2);
      expect(Math.abs(after.y - c.y)).toBeLessThan(2);
    },
  },
  {
    id: "S42",
    title: "a pinch zooms smoothly (Chromium: Ctrl wheel; Safari: gesture events)",
    run: async (h) => {
      const s = await h.scale();
      await h.wheel({ deltaY: -3, ctrlKey: true });
      const pinched = await h.scale();
      expect(pinched).toBeGreaterThan(s);
      expect(pinched).toBeLessThan(s * 1.2);
      const c = await h.centre("B");
      await h.page.evaluate(([x, y]) => {
        const svg = document.querySelector("svg.diagram")!;
        const fire = (type: string, scale: number) => svg.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { scale, clientX: x, clientY: y }));
        fire("gesturestart", 1);
        fire("gesturechange", 1.3);
        fire("gestureend", 1.3);
      }, [c.x, c.y] as const);
      await expect.poll(() => h.scale()).toBeCloseTo(pinched * 1.2, 3);
    },
  },
  {
    id: "S43",
    title: "Space+wheel zooms",
    run: async (h) => {
      const s = await h.scale();
      await h.click(await h.empty());
      await h.page.keyboard.down(" ");
      await h.trackpad(0, -4);
      await h.page.keyboard.up(" ");
      await expect.poll(() => h.scale()).toBeCloseTo(s * 1.2, 3);
    },
  },
  {
    id: "S44",
    title: "Alt+click where D and E overlap selects the shape behind",
    run: async (h) => {
      const e = await h.node("E");
      const d = await h.node("D");
      const at = await h.screen((e.x + d.x + d.w) / 2, (e.y + d.y + d.h) / 2);
      await h.click(at);
      const top = await h.selected();
      expect(top).toHaveLength(1);
      await h.click(at, ["Alt"]);
      const behind = await h.selected();
      expect(behind).toHaveLength(1);
      expect(["D", "E"]).toContain(behind[0]);
      expect(behind[0]).not.toBe(top[0]);
    },
  },
];

/** AC-25: the excepted draw.io gestures change nothing (X-1 - X-10). */
export const EXCEPTED: Scenario[] = [
  {
    id: "E1",
    title: "a rectangle around an edge only selects nothing (X-1)",
    run: async (h) => {
      const g = await h.geo();
      const [p, q] = g.edges[edgeKey("A", "ab", "B")]!.points;
      await h.band(Math.min(p![0], q![0]) + 15, Math.min(p![1], q![1]) - 8, Math.max(p![0], q![0]) - 15, Math.max(p![1], q![1]) + 8);
      await h.expectSelected();
      await expect(h.page.locator("g.edge.selected")).toHaveCount(0);
    },
  },
  {
    id: "E2",
    title: "dropping a selected edge's end on another shape keeps both shapes connected and moves only that end (X-2, spec 0023)",
    run: async (h) => {
      const key = edgeKey("A", "ab", "B");
      const before = await h.geo();
      const { points } = before.edges[key]!;
      await h.page.locator(`g.edge[data-key="${key}"] text.edge-label`).click();
      await expect(h.page.locator("g.edge.selected")).toHaveCount(1);
      const end = points.at(-1)!;
      await h.drag(await h.screen(end[0], end[1]), await h.centre("C"));
      const after = await h.geo();
      const b = after.nodes[PNS + "B"]!;
      expect(after.nodes).toEqual(before.nodes);
      expect(Object.keys(after.edges)).toEqual(Object.keys(before.edges));
      for (const other of Object.keys(before.edges).filter((k) => k !== key)) expect(after.edges[other]).toEqual(before.edges[other]);
      expect(after.edges[key]!.points).toEqual([...points.slice(0, -1), [b.x + b.w, b.y + b.h / 2]]);
    },
  },
  {
    id: "E3",
    title: "Cmd/Ctrl+Arrow (resize in draw.io) changes nothing (X-3)",
    run: async (h) => {
      await h.select("A");
      const before = await h.snapshot();
      await h.page.keyboard.press("ControlOrMeta+ArrowRight");
      await h.page.keyboard.press("ControlOrMeta+Shift+ArrowDown");
      expect(await h.snapshot()).toBe(before);
    },
  },
  {
    id: "E4",
    title: "hovering a shape shows no connection arrows (X-4)",
    run: async (h) => {
      const count = await h.page.locator("svg.diagram *").count();
      const c = await h.centre("A");
      await h.page.mouse.move(c.x, c.y);
      await h.page.waitForTimeout(200);
      expect(await h.page.locator("svg.diagram *").count()).toBe(count);
    },
  },
  {
    id: "E5",
    title: "double-clicking a shape or the canvas acts as a single click (X-5)",
    run: async (h) => {
      const before = await h.snapshot();
      const c = await h.centre("A");
      await h.page.mouse.dblclick(c.x, c.y);
      await h.expectSelected("A");
      const e = await h.empty();
      await h.page.mouse.dblclick(e.x, e.y);
      await h.expectSelected();
      expect(await h.snapshot()).toBe(before);
    },
  },
  {
    id: "E6",
    title: "Delete, copy, paste, cut, duplicate, Alt+Shift+Arrow and Cmd/Ctrl+drag create or delete nothing (X-6)",
    run: async (h) => {
      await h.select("A");
      const before = await h.snapshot();
      await h.dragBy("B", 60, 40, { mods: ["ControlOrMeta"] });
      // Keys after the drag: Cmd/Ctrl+C is Copy for draw.io since spec 0003 FR-7, and its notice or
      // error banner moves the diagram pane down, which would make a later drag miss its shape.
      for (const k of ["Delete", "Backspace", "ControlOrMeta+c", "ControlOrMeta+v", "ControlOrMeta+x", "ControlOrMeta+d", "Alt+Shift+ArrowRight"]) await h.page.keyboard.press(k);
      expect(await h.snapshot()).toBe(before);
      await h.expectSelected("A", "B");
    },
  },
  {
    id: "E7",
    title: "Cmd/Ctrl+Shift+Alt drag (insert space in draw.io) changes nothing (X-9)",
    run: async (h) => {
      await h.select("A");
      const [before, t] = [await h.snapshot(), await h.transform()];
      const e = await h.empty();
      await h.drag(e, { x: e.x + 80, y: e.y + 40 }, { mods: ["ControlOrMeta", "Shift", "Alt"] });
      expect(await h.snapshot()).toBe(before);
      expect(await h.transform()).toBe(t);
      await h.expectSelected("A");
    },
  },
  {
    id: "E8",
    title: "no page outline and no scrollbars (X-10)",
    run: async (h) => {
      const pane = h.page.locator(".pane-diagram");
      const overflow = await pane.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
      expect(overflow).toEqual([0, 0]);
      await expect(h.page.locator("svg.diagram .page, svg.diagram .page-outline")).toHaveCount(0);
    },
  },
];
