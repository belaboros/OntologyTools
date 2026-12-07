// reframe (spec 0019 FR-1, FR-2, FR-6; ADR-1013): brings a layout in line with changed frames. Boxes
// change between frame and plain shape in place, shapes move in and out (memberships.ts), hidden arrows
// go and returning ones get a new route. Everything else stays.
import { EMPTY_LAYOUT, type Box, type EdgeRoute, type Layout, type Point, type VisibleGraph } from "../model/index.ts";
import { frameContext, layoutRules, minFrameBox, refitRoutes, type FrameContext } from "../layout/index.ts";
import { nodeSize } from "./elk.ts";
import { applyMemberships, type FrameChange } from "./memberships.ts";
import { placeNew, type PlaceOptions } from "./place-new.ts";

export type ReframeOptions = Pick<PlaceOptions, "guide" | "measure">;

/** Boxes that change kind, at the same top-left corner: the empty frame's size or the shape's usual size. */
function convertedBoxes(layout: Layout, visible: VisibleGraph, ctx: FrameContext, options: ReframeOptions): Layout["nodes"] {
  const isFrame = new Set(visible.frames.frames.map((f) => f.key));
  const wasFrame = new Set(layout.frames ?? []);
  const converted: Layout["nodes"] = {};
  for (const n of visible.nodes) {
    const box = layout.nodes[n.key];
    if (!box || isFrame.has(n.key) === wasFrame.has(n.key)) continue;
    const { w, h } = isFrame.has(n.key) ? minFrameBox(EMPTY_LAYOUT, ctx, n.key) : nodeSize(n, options.guide, options.measure);
    converted[n.key] = { x: box.x, y: box.y, w, h };
  }
  return converted;
}

const sameBox = (a: Box | undefined, b: Box | undefined) => a === b || (a && b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);
const samePoints = (a: readonly Point[], b: readonly Point[]) => a.length === b.length && a.every((p, i) => p[0] === b[i]![0] && p[1] === b[i]![1]);
const sameLabel = (a: EdgeRoute, b: EdgeRoute) => a.label?.dx === b.label?.dx && a.label?.dy === b.label?.dy;
const sameRoute = (a: EdgeRoute | undefined, b: EdgeRoute | undefined) => a === b || (a && b && samePoints(a.points, b.points) && sameLabel(a, b));

function sameEntries<T>(a: Record<string, T>, b: Record<string, T>, same: (x: T | undefined, y: T | undefined) => unknown): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => same(a[k], b[k]));
}

const sameLayout = (a: Layout, b: Layout): boolean =>
  sameEntries(a.nodes, b.nodes, sameBox) && sameEntries(a.edges, b.edges, sameRoute) && (a.frames ?? []).join(" ") === (b.frames ?? []).join(" ");

/** The layout in line with the frames of `visible`; the same object if nothing differs. */
export function reframe(layout: Layout, visible: VisibleGraph, change: FrameChange, options: ReframeOptions): Layout {
  const rules = layoutRules(options.guide);
  const ctx = frameContext(visible, options.measure, rules);
  const drawn = new Set(visible.edges.map((e) => e.key));
  const edges = Object.fromEntries(Object.entries(layout.edges).filter(([key]) => drawn.has(key)));
  const converted = convertedBoxes(layout, visible, ctx, options);
  const boxes: Layout = { nodes: { ...layout.nodes, ...converted }, edges };
  // Members of a frame that did not exist before all enter it.
  const joined = visible.frames.frames.flatMap((f) => (converted[f.key] ? f.members : []));
  const moved = applyMemberships(refitRoutes(boxes, new Set(Object.keys(converted)), rules), ctx, { ...change, entered: [...change.entered, ...joined] });
  const next = placeNew(visible, moved, { guide: options.guide, measure: options.measure });
  return sameLayout(next, layout) ? layout : next;
}
