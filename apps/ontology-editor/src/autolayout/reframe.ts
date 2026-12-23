// reframe (spec 0019 FR-1, FR-2, FR-6; spec 0021 FR-1, FR-2; ADR-1013): brings a layout in line with changed
// frames and grids. Boxes change between plain shape, frame and grid in place, shapes move in and out of frames
// (memberships.ts), former bars and headings go near their old grid, hidden arrows go and returning ones get a new
// route. Everything else stays.
import { boxKinds, EMPTY_LAYOUT, treeKinds, type Box, type BoxKind, type DiagramNode, type EdgeRoute, type FrameTree, type Layout, type PlacedEnd, type Point, type VisibleGraph } from "../model/index.ts";
import { nodeSize } from "../guide/index.ts";
import { frameContext, gridSize, layoutRules, minFrameBox, refitRoutes, type FrameContext, type Size } from "../layout/index.ts";
import { formerBars, type Near } from "./former-bars.ts";
import { applyMemberships, type FrameChange } from "./memberships.ts";
import { placeNew, type PlaceOptions } from "./place-new.ts";

export type ReframeOptions = Pick<PlaceOptions, "guide" | "measure">;

/** The size of a box that becomes a shape, an empty frame or a grid. */
function newSize(n: DiagramNode, kind: BoxKind, ctx: FrameContext, options: ReframeOptions): Size {
  if (kind === "grid") return gridSize(ctx, n.key).preferred;
  return kind === "frame" ? minFrameBox(EMPTY_LAYOUT, ctx, n.key) : nodeSize(n, options.guide, options.measure);
}

/**
 * The boxes after the change of kind, and the keys that got another kind at the same top-left corner. What
 * becomes or was arranged in a grid (a bar or heading) has no box here: it is arranged, or placed as new.
 */
function convertedBoxes(layout: Layout, visible: VisibleGraph, ctx: FrameContext, options: ReframeOptions): { nodes: Layout["nodes"]; converted: Set<string> } {
  const was = boxKinds(layout);
  const is = treeKinds(visible.frames);
  const nodes = { ...layout.nodes };
  const converted = new Set<string>();
  for (const n of visible.nodes) {
    const box = nodes[n.key];
    const [before, now] = [was.get(n.key), is.get(n.key) ?? "shape"];
    if (!box || before === now) continue;
    if (before === "bar" || now === "bar") {
      delete nodes[n.key];
      continue;
    }
    const { w, h } = newSize(n, now, ctx, options);
    nodes[n.key] = { x: box.x, y: box.y, w, h };
    converted.add(n.key);
  }
  return { nodes, converted };
}

/** The former bars, columns first and then rows, as they were in their grid, and then the former headings. */
function inBarOrder(layout: Layout, tree: FrameTree, { released }: FrameChange): Near {
  const near = formerBars(layout, tree);
  const keys = new Set([...released.map((r) => r.member), ...near.keys()]);
  return new Map([...keys].flatMap((key) => (near.has(key) ? [[key, near.get(key)!]] : [])));
}

const sameBox = (a: Box | undefined, b: Box | undefined) => a === b || (a && b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);
const samePoints = (a: readonly Point[], b: readonly Point[]) => a.length === b.length && a.every((p, i) => p[0] === b[i]![0] && p[1] === b[i]![1]);
const sameLabel = (a: EdgeRoute, b: EdgeRoute) => a.label?.dx === b.label?.dx && a.label?.dy === b.label?.dy;
const sameEnd = (a: PlacedEnd | undefined, b: PlacedEnd | undefined) => a?.side === b?.side && a?.at === b?.at;
const samePlaced = (a: EdgeRoute, b: EdgeRoute) => sameEnd(a.placed?.source, b.placed?.source) && sameEnd(a.placed?.target, b.placed?.target);
const sameRoute = (a: EdgeRoute | undefined, b: EdgeRoute | undefined) => a === b || (a && b && samePoints(a.points, b.points) && sameLabel(a, b) && samePlaced(a, b) && a.bends === b.bends);

function sameEntries<T>(a: Record<string, T>, b: Record<string, T>, same: (x: T | undefined, y: T | undefined) => unknown): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => same(a[k], b[k]));
}

const sameLayout = (a: Layout, b: Layout): boolean =>
  sameEntries(a.nodes, b.nodes, sameBox) && sameEntries(a.edges, b.edges, sameRoute) && (a.frames ?? []).join(" ") === (b.frames ?? []).join(" ") && sameEntries(a.grids ?? {}, b.grids ?? {}, (x, y) => x?.join(" ") === y?.join(" "));

/** The layout in line with the frames of `visible`; the same object if nothing differs. */
export function reframe(layout: Layout, visible: VisibleGraph, change: FrameChange, options: ReframeOptions): Layout {
  const ctx = frameContext(visible, options.measure, layoutRules(options.guide));
  const drawn = new Set(visible.edges.map((e) => e.key));
  const edges = Object.fromEntries(Object.entries(layout.edges).filter(([key]) => drawn.has(key)));
  const { nodes, converted } = convertedBoxes(layout, visible, ctx, options);
  const boxes: Layout = { nodes, edges };
  // Members of a frame that did not exist before all enter it.
  const joined = visible.frames.frames.flatMap((f) => (converted.has(f.key) ? f.members : []));
  const moved = applyMemberships(refitRoutes(boxes, converted, ctx), ctx, { ...change, entered: [...change.entered, ...joined] });
  const next = placeNew(visible, moved, { guide: options.guide, measure: options.measure, near: inBarOrder(layout, visible.frames, change) });
  return sameLayout(next, layout) ? layout : next;
}
