// moveNode (FR-11): moves one box and keeps every attached edge attached and orthogonal; a group
// move of one (see move-nodes.ts).
import type { Layout } from "../model/index.ts";
import { moveNodes } from "./move-nodes.ts";

export function moveNode(layout: Layout, nodeKey: string, dx: number, dy: number): Layout {
  return moveNodes(layout, [nodeKey], dx, dy);
}
