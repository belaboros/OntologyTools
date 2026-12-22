// moveNodes: moves boxes by one offset when a shape enters or leaves a frame (spec 0019 FR-6). A moved frame takes
// its members along, a bar its grid, and the frames around a moved box grow. Edges with both ends in the set are
// moved unchanged, edges with one end in it are fitted. The user's own drags are edits of the diagram-editor package.
import type { Layout, Point } from "../model/index.ts";
import type { FrameContext } from "./frame-context.ts";
import { growFrames, withDescendants } from "./frames.ts";
import { endsOf, fitEdges } from "./routing.ts";

export function moveNodes(layout: Layout, keys: readonly string[], dx: number, dy: number, ctx: FrameContext): Layout {
  const moved = new Set(withDescendants(ctx, keys).filter((key) => layout.nodes[key]));
  const [rx, ry] = [Math.round(dx), Math.round(dy)];
  if (!moved.size || (rx === 0 && ry === 0)) return layout;
  const nodes = { ...layout.nodes };
  for (const key of moved) nodes[key] = { ...nodes[key]!, x: nodes[key]!.x + rx, y: nodes[key]!.y + ry };
  const edges = { ...layout.edges };
  const cut: string[] = [];
  for (const [key, route] of Object.entries(layout.edges)) {
    const ends = endsOf(key);
    const count = ends ? [ends.source, ends.target].filter((end) => moved.has(end)).length : 0;
    if (count === 2) edges[key] = { ...route, points: route.points.map(([x, y]): Point => [x + rx, y + ry]) };
    else if (count === 1) cut.push(key);
  }
  return growFrames(fitEdges({ ...layout, nodes, edges }, cut, ctx), ctx, moved);
}
