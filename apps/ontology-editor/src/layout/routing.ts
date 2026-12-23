// The routes of the arrows (spec 0025 FR-4, ADR-1020). This is the only file that calls edge-layouter. A layout
// holds whole units, as its file does, so every route is rounded here.
import { attachEnds, layoutEdges, listAlgorithms, nearestEnd, pointOfEnd, rerouteEdges, type LayoutEdge, type LayoutInput, type LayoutShape, type Outline } from "@diagram-layout/edge-layouter";
import { hasNoZeroSegment, isOnBorder, parseEdgeKey, type Box, type EdgeRoute, type Layout, type PlacedEnd, type Point } from "../model/index.ts";
import { middleOf } from "./label.ts";
import type { RouteRules } from "./rules.ts";

/** The algorithm of edge-layouter for every route the app makes itself, and the first choice of Layout Edges (spec 0025 FR-4). */
export const ROUTING_ALGORITHM = "center-to-center";

/** An algorithm the user can choose for Layout Edges (spec 0028). */
export interface RoutingAlgorithm {
  id: string;
  name: string;
}

export const routingAlgorithms = (): readonly RoutingAlgorithm[] => listAlgorithms();

/** The algorithm for routes with `bends` (spec 0030): the one with only horizontal and vertical lines. */
export function rightAngledAlgorithm(): string {
  const found = listAlgorithms().find(({ rightAngled }) => rightAngled);
  if (!found) throw new Error("edge-layouter has no right-angled algorithm");
  return found.id;
}

/** How far an end may be from its place: rounding moves a point by up to 0.71 in the file and again after an edit. */
const TOLERANCE = 1.5;
/** How far rounding moves a point. */
const ROUNDING = 0.71;
/** Two arrows closer together than this part of the lane step count as one line. */
const SAME_LINE = 0.75;
/** From an end along its line, to see on which side of the outline it runs. */
const STEP = 3;

/** What routing needs besides the layout. A `FrameContext` is one too. */
export interface RouteContext {
  rules: RouteRules;
  /** The outline a shape is drawn with. */
  outlineOf: (key: string) => Outline;
}

export interface Ends {
  source: string;
  target: string;
}

/** Source and target node keys of an edge, from its key. */
export function endsOf(edgeKey: string): Ends | undefined {
  const parts = parseEdgeKey(edgeKey);
  return parts ? { source: parts.subject, target: parts.object } : undefined;
}

/** An arrow whose shapes both have a box. */
interface Arrow extends Ends {
  key: string;
  route: EdgeRoute;
}

function arrowOf({ nodes, edges }: Layout, key: string): Arrow | undefined {
  const ends = endsOf(key);
  const route = edges[key];
  return ends && route && nodes[ends.source] && nodes[ends.target] ? { key, route, ...ends } : undefined;
}

const shapeOf = ({ nodes }: Layout, id: string, ctx: RouteContext): LayoutShape => ({ id, ...nodes[id]!, outline: ctx.outlineOf(id) });

function inputOf(layout: Layout, arrows: readonly Arrow[], ctx: RouteContext): LayoutInput {
  const ids = [...new Set(arrows.flatMap(({ source, target }) => [source, target]))];
  const edges = arrows.map(({ key, source, target, route }): LayoutEdge => ({ id: key, source, target, points: route.points, ...(route.placed ? { placed: route.placed } : {}) }));
  return { shapes: ids.map((id) => shapeOf(layout, id, ctx)), edges };
}

/** A route in whole units. Shapes that nearly touch can leave no length; the line then gets one unit. */
export function wholeRoute(points: readonly Point[]): Point[] {
  const whole = points.map(([x, y]): Point => [Math.round(x) + 0, Math.round(y) + 0]);
  const distinct = whole.filter((p, i) => i === 0 || p[0] !== whole[i - 1]![0] || p[1] !== whole[i - 1]![1]);
  const [only] = distinct;
  return distinct.length === 1 && only ? [only, [only[0] + 1, only[1]]] : distinct;
}

const optionsOf = ({ rules }: RouteContext) => ({ algorithm: ROUTING_ALGORITHM, parallelGap: rules.laneStep });

/** New routes for these arrows as edge-layouter gives them together; placed ends stay. */
function routesOf(layout: Layout, arrows: readonly Arrow[], ctx: RouteContext): Map<string, Point[]> {
  const input = inputOf(layout, arrows, ctx);
  const routes = rerouteEdges(input, input.shapes.map(({ id }) => id), optionsOf(ctx));
  return new Map(arrows.map(({ key }) => [key, wholeRoute(routes[key]!)]));
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * A lane for one more arrow beside `used`, which don't move (spec 0016 FR-7). edge-layouter spreads only the arrows
 * it gets, so it is asked for more and more parallel ones until one of them is on a line of its own.
 */
function freeLane(layout: Layout, arrow: Arrow, used: readonly (readonly Point[])[], ctx: RouteContext): Point[] {
  const taken = used.map(middleOf);
  let best: { points: Point[]; room: number } | undefined;
  for (let count = 1; count <= 2 * used.length + 3; count++) {
    const lanes = Array.from({ length: count }, (_, i): LayoutEdge => ({ id: String(i), source: arrow.source, target: arrow.target }));
    const routes = layoutEdges({ shapes: inputOf(layout, [arrow], ctx).shapes, edges: lanes }, optionsOf(ctx));
    for (const { id } of lanes) {
      const points = wholeRoute(routes[id]!);
      const room = Math.min(...taken.map((middle) => distance(middle, middleOf(points))));
      if (!best || room > best.room) best = { points, room };
      if (room >= ctx.rules.laneStep * SAME_LINE) return points;
    }
  }
  return best!.points; // shapes too small for another line
}

const pairOf = ({ source, target }: Ends) => (source < target ? `${source} ${target}` : `${target} ${source}`);

/** The arrows of the layout by the two shapes they connect, in either direction. */
function pairsOf(layout: Layout): Map<string, Arrow[]> {
  const pairs = new Map<string, Arrow[]>();
  for (const key of Object.keys(layout.edges)) {
    const arrow = arrowOf(layout, key);
    if (!arrow) continue;
    const pair = pairs.get(pairOf(arrow));
    if (pair) pair.push(arrow);
    else pairs.set(pairOf(arrow), [arrow]);
  }
  return pairs;
}

/** New routes for some of the arrows between two shapes, clear of the others. */
function besideOthers(layout: Layout, arrows: readonly Arrow[], others: readonly Arrow[], ctx: RouteContext): Map<string, Point[]> {
  const routes = new Map<string, Point[]>();
  const used = others.map(({ route }) => route.points);
  for (const arrow of arrows) {
    const points = arrow.route.placed ? routesOf(layout, [arrow], ctx).get(arrow.key)! : freeLane(layout, arrow, used, ctx);
    routes.set(arrow.key, points);
    used.push(points);
  }
  return routes;
}

function withRoutes(layout: Layout, routes: ReadonlyMap<string, Point[]>): Layout {
  if (!routes.size) return layout;
  const edges = { ...layout.edges };
  for (const [key, points] of routes) edges[key] = { ...edges[key]!, points };
  return { ...layout, edges };
}

/** New routes without bend points for these arrows. Placed ends stay, and so does every other arrow. */
export function routeEdges(layout: Layout, keys: Iterable<string>, ctx: RouteContext): Layout {
  const chosen = new Set(keys);
  const together: Arrow[] = [];
  const routes = new Map<string, Point[]>();
  for (const pair of pairsOf(layout).values()) {
    const arrows = pair.filter(({ key }) => chosen.has(key));
    const others = pair.filter(({ key, route }) => !chosen.has(key) && route.points.length >= 2);
    if (!others.length) together.push(...arrows);
    else for (const [key, points] of besideOthers(layout, arrows, others, ctx)) routes.set(key, points);
  }
  if (together.length) for (const [key, points] of routesOf(layout, together, ctx)) routes.set(key, points);
  return withRoutes(layout, routes);
}

function isStrictlyIn([x, y]: Point, box: Box): boolean {
  return x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h;
}

const isWithin = (inner: Box, outer: Box) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

/**
 * True if the corners of a route come from the router, for example those of a loop at one shape or over two that
 * overlap. They are no bend points of the user. The file doesn't say it; the shapes do: nobody bends an arrow
 * where the router itself gives corners.
 */
export function hasRoutedCorners(layout: Layout, key: string, ctx: RouteContext): boolean {
  const arrow = arrowOf(layout, key);
  if (!arrow || arrow.route.points.length < 3) return false;
  if (arrow.route.bends) return true;
  return arrow.source === arrow.target || routesOf(layout, [arrow], ctx).get(key)!.length > 2;
}

/** The bend points outside both shapes; none if the router made the corners. */
function bendsOf(layout: Layout, arrow: Arrow, ctx: RouteContext): Point[] {
  const { key, source, target, route } = arrow;
  if (route.points.length < 3 || hasRoutedCorners(layout, key, ctx)) return [];
  const boxes = [layout.nodes[source]!, layout.nodes[target]!];
  return route.points.slice(1, -1).filter((p) => !boxes.some((box) => isStrictlyIn(p, box) || isOnBorder(p, box)));
}

/** The route of an arrow with its bend points, and its ends fitted to its shapes again. */
function attached(layout: Layout, arrow: Arrow, bends: readonly Point[], ctx: RouteContext): Point[] {
  const { points } = arrow.route;
  const route = { ...arrow.route, points: [points[0]!, ...bends, points.at(-1)!] };
  return wholeRoute(attachEnds(inputOf(layout, [{ ...arrow, route }], ctx), arrow.key));
}

/** New right-angled routes for these arrows, around all shapes and beside every other arrow. Placed ends stay. */
function routeRightAngled(layout: Layout, keys: readonly string[], ctx: RouteContext): Layout {
  if (!keys.length) return layout;
  const chosen = new Set(keys);
  const arrows = Object.keys(layout.edges).flatMap((key) => arrowOf(layout, key) ?? []);
  const known = arrows.filter(({ key, route }) => chosen.has(key) || route.points.length >= 2);
  const shapes = Object.keys(layout.nodes).map((id) => shapeOf(layout, id, ctx));
  const keep = known.flatMap(({ key }) => (chosen.has(key) ? [] : [key]));
  const ends = new Set(known.flatMap(({ key, source }) => (chosen.has(key) ? [source] : [])));
  const routes = rerouteEdges({ shapes, edges: inputOf(layout, known, ctx).edges }, [...ends], { ...optionsOf(ctx), algorithm: rightAngledAlgorithm(), keep });
  return withRoutes(layout, new Map(keys.map((key) => [key, wholeRoute(routes[key]!)])));
}

/**
 * The routes of these arrows after their shapes may have changed: bend points and placed ends stay, a right-angled
 * route stays right-angled, the rest is new.
 */
export function fitEdges(layout: Layout, keys: Iterable<string>, ctx: RouteContext): Layout {
  const bent = new Map<string, Point[]>();
  const straight: string[] = [];
  const rightAngled: string[] = [];
  for (const key of keys) {
    const arrow = arrowOf(layout, key);
    if (!arrow) continue;
    if (arrow.route.bends) {
      rightAngled.push(key);
      continue;
    }
    const bends = bendsOf(layout, arrow, ctx);
    if (bends.length) bent.set(key, attached(layout, arrow, bends, ctx));
    else straight.push(key);
  }
  return routeRightAngled(routeEdges(withRoutes(layout, bent), straight, ctx), rightAngled, ctx);
}

/** The radius of the corners. */
const radiusOf = ({ w, h, outline }: LayoutShape) => Math.min(w / 2, h / 2, outline.kind === "rect" ? outline.radius : Infinity);

/** True if a point is clearly inside the outline: a round corner leaves a part of the box outside. */
function isInOutline(point: Point, shape: LayoutShape): boolean {
  if (!isStrictlyIn(point, shape)) return false;
  const radius = radiusOf(shape);
  const [x, y] = [shape.w / 2 - radius, shape.h / 2 - radius];
  const across = Math.abs(point[0] - shape.x - shape.w / 2) - x;
  const down = Math.abs(point[1] - shape.y - shape.h / 2) - y;
  return across <= 0 || down <= 0 || Math.hypot(across, down) < radius - ROUNDING;
}

/** True if a line leaves its own shape at this end. Between a shape and the one around it, it may run inside the outer one. */
function leaves(end: Point, next: Point, own: LayoutShape, other: LayoutShape): boolean {
  if (isWithin(other, own)) return true;
  const length = distance(end, next);
  const part = Math.min(STEP, length) / length;
  return !isInOutline([end[0] + (next[0] - end[0]) * part, end[1] + (next[1] - end[1]) * part], own);
}

interface EndPlace {
  shape: LayoutShape;
  other: LayoutShape;
  placed: PlacedEnd | undefined;
}

function isEndSettled(end: Point, next: Point, { shape, other, placed }: EndPlace): boolean {
  if (placed) return distance(end, pointOfEnd(placed, shape)) <= TOLERANCE;
  const isAtShape = isOnBorder(end, shape) || distance(end, pointOfEnd(nearestEnd(end, shape), shape)) <= TOLERANCE;
  return isAtShape && leaves(end, next, shape, other);
}

/** The route invariant: a route that fulfils it can stay as it is. A line at a placed end may cross its own shape. */
export function isSettled(layout: Layout, key: string, ctx: RouteContext): boolean {
  const arrow = arrowOf(layout, key);
  if (!arrow) return false;
  const { points, placed } = arrow.route;
  const [first, second, beforeLast, last] = [points[0], points[1], points.at(-2), points.at(-1)];
  if (!first || !second || !beforeLast || !last || !hasNoZeroSegment(points)) return false;
  const [source, target] = [shapeOf(layout, arrow.source, ctx), shapeOf(layout, arrow.target, ctx)];
  return isEndSettled(first, second, { shape: source, other: target, placed: placed?.source }) && isEndSettled(last, beforeLast, { shape: target, other: source, placed: placed?.target });
}

/** Makes both ends of an arrow automatic and chooses them at once; its bend points stay (spec 0023 FR-9). */
export function resetEnds(layout: Layout, key: string, ctx: RouteContext): Layout {
  const route = layout.edges[key];
  if (!route?.placed || !arrowOf(layout, key)) return layout;
  const { placed: _, ...automatic } = route;
  return fitEdges({ ...layout, edges: { ...layout.edges, [key]: automatic } }, [key], ctx);
}
