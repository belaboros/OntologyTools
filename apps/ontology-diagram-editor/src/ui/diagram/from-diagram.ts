// What an edit of DiagramEditor changed, back into the layout (spec 0025). A layout holds whole units, as its file
// does; an edit that leaves nothing changed after rounding gives the same layout.
import type { Diagram, DiagramEdge, DiagramShape } from "@diagram-layout/diagram-editor";
import { wholeRoute } from "../../layout/index.ts";
import { isRightAngled, type Bends, type Box, type EdgeRoute, type LabelOffset, type Layout, type PlacedEnds, type Point } from "../../model/index.ts";

/** The elements that are not the same objects as before. */
function changed<T extends { id: string }>(before: readonly T[], after: readonly T[]): T[] {
  const known = new Set(before);
  return after.filter((element) => !known.has(element));
}

/** `+ 0` turns -0 into 0, which the file doesn't distinguish. */
const whole = (value: number) => Math.round(value) + 0;

function boxOf({ x, y, w, h }: DiagramShape): Box {
  return { x: whole(x), y: whole(y), w: whole(w), h: whole(h) };
}

const sameBox = (a: Box | undefined, b: Box) => a?.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
const samePoints = (a: readonly Point[], b: readonly Point[]) => a.length === b.length && a.every(([x, y], i) => x === b[i]![0] && y === b[i]![1]);
const sameLabel = (a: LabelOffset | undefined, b: LabelOffset | undefined) => a?.dx === b?.dx && a?.dy === b?.dy;
const sameRoute = (a: EdgeRoute, b: EdgeRoute) => a.placed === b.placed && a.bends === b.bends && samePoints(a.points, b.points) && sameLabel(a.label, b.label);

/** The placed ends, at least one, without the ones that are automatic. */
function placedOf({ placed }: DiagramEdge): PlacedEnds | undefined {
  const { source, target } = placed ?? {};
  return source || target ? { ...(source ? { source } : {}), ...(target ? { target } : {}) } : undefined;
}

/** The label offset of a changed arrow. An arrow without a label keeps an offset that the layout has for it. */
function offsetOf({ label }: DiagramEdge, route: EdgeRoute): LabelOffset | undefined {
  if (!label) return route.label;
  const offset = { dx: whole(label.dx), dy: whole(label.dy) };
  return route.label || offset.dx || offset.dy ? offset : undefined;
}

/** What an edit did. */
export interface EditKind {
  /** Its new routes come from a right-angled algorithm. Only rounded ones say so themselves, by their bend radius. */
  rightAngled?: boolean;
}

/** Whether a changed arrow is right-angled, and how its bends are drawn. */
function bendsOf(edge: DiagramEdge, before: DiagramEdge | undefined, route: EdgeRoute, { rightAngled = false }: EditKind): Bends | undefined {
  if (edge.look.bendRadius) return "rounded";
  const isNew = rightAngled && edge.points !== before?.points;
  return (isNew || route.bends === "sharp") && isRightAngled(edge.points) ? "sharp" : undefined;
}

/** The route of a changed arrow; the same object if it is the same. */
function routeOf(edge: DiagramEdge, before: DiagramEdge | undefined, route: EdgeRoute, kind: EditKind): EdgeRoute {
  const placed = edge.placed === before?.placed ? route.placed : placedOf(edge);
  const label = offsetOf(edge, route);
  const bends = bendsOf(edge, before, route, kind);
  const next: EdgeRoute = { points: wholeRoute(edge.points), ...(label ? { label } : {}), ...(placed ? { placed } : {}), ...(bends ? { bends } : {}) };
  return sameRoute(route, next) ? route : next;
}

/** The layout after an edit that turned the diagram `before`, made from `layout`, into `after`. */
export function withEdit(layout: Layout, before: Diagram, after: Diagram, kind: EditKind = {}): Layout {
  const boxes = changed(before.shapes, after.shapes)
    .map((shape) => [shape.id, boxOf(shape)] as const)
    .filter(([key, box]) => !sameBox(layout.nodes[key], box));
  const known = new Map(before.edges.map((edge) => [edge.id, edge]));
  const routes = changed(before.edges, after.edges).flatMap((edge) => {
    const route = layout.edges[edge.id];
    const next = route && routeOf(edge, known.get(edge.id), route, kind);
    return next && next !== route ? [[edge.id, next] as const] : [];
  });
  if (!boxes.length && !routes.length) return layout;
  return { ...layout, nodes: { ...layout.nodes, ...Object.fromEntries(boxes) }, edges: { ...layout.edges, ...Object.fromEntries(routes) } };
}
