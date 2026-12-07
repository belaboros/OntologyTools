// Merge a saved (or in-memory) layout with a possibly changed graph (FR-18, ADR-1003): keep what
// still exists, resize boxes to the design guide's size for their text (spec 0007 FR-10), fit the
// kept routes of changed boxes keeping their bend points (the others stay as saved, spec 0016 FR-7),
// place new elements without moving others, and count what is new and what was removed. An entry is
// kept only if its kind still matches (a frame box for a frame, a plain box for a shape; spec 0006
// FR-12, ADR-1007); otherwise it counts as removed and the element is placed as new. Frames are
// never resized to their label.
import { EMPTY_FRAME_TREE, type DiagramGraph, type FrameTree, type Layout } from "../model/index.ts";
import type { DesignGuide } from "../guide/index.ts";
import { nodeSize, placeNew, type Release, type TextMeasurer } from "../autolayout/index.ts";

export interface MergeOptions {
  guide: DesignGuide;
  measure: TextMeasurer;
  /** Shapes that left a frame since the layout was made; they move out of it (spec 0019 FR-12). */
  released?: readonly Release[];
}

export interface Merged {
  layout: Layout;
  added: number;
  removed: number;
}

/**
 * A stored width is kept unless the label now measures clearly different. Fonts differ a little
 * between browsers, so a small difference means "same label" and keeps the picture identical.
 */
function changedWidth(stored: number, measured: number): boolean {
  return Math.abs(stored - measured) > Math.max(8, stored * 0.15);
}

type MergeGraph = Pick<DiagramGraph, "nodes" | "edges"> & { frames?: FrameTree };

function resizedNodes(graph: MergeGraph, nodes: Layout["nodes"], options: MergeOptions): Layout["nodes"] {
  nodes = { ...nodes };
  const frames = new Set((graph.frames ?? EMPTY_FRAME_TREE).frames.map((f) => f.key));
  for (const n of graph.nodes) {
    const box = nodes[n.key];
    if (!box || frames.has(n.key)) continue;
    const size = nodeSize(n, options.guide, options.measure);
    if (changedWidth(box.w, size.w) || box.h !== size.h) nodes[n.key] = { ...box, ...size };
  }
  return nodes;
}

function countMissing(keys: string[], present: Set<string>): number {
  return keys.filter((k) => !present.has(k)).length;
}

/** The node entries whose kind (frame or plain shape) matches the graph, and the keys of the others. */
function sameKind(graph: MergeGraph, layout: Layout): { nodes: Layout["nodes"]; changed: string[] } {
  const isFrame = new Set((graph.frames ?? EMPTY_FRAME_TREE).frames.map((f) => f.key));
  const wasFrame = new Set(layout.frames ?? []);
  const nodes: Layout["nodes"] = {};
  const changed: string[] = [];
  for (const [key, box] of Object.entries(layout.nodes)) {
    if (isFrame.has(key) === wasFrame.has(key)) nodes[key] = box;
    else changed.push(key);
  }
  return { nodes, changed };
}

export function mergeLayout(graph: MergeGraph, layout: Layout, options: MergeOptions): Merged {
  const kind = sameKind(graph, layout);
  const nodes = resizedNodes(graph, kind.nodes, options);
  const placed = placeNew(graph, { nodes, edges: layout.edges }, { guide: options.guide, measure: options.measure, savedNodes: layout.nodes, released: options.released ?? [] });
  const graphKeys = new Set([...graph.nodes.map((n) => n.key), ...graph.edges.map((e) => e.key)]);
  const layoutKeys = new Set([...Object.keys(kind.nodes), ...Object.keys(layout.edges)]);
  return {
    layout: placed,
    added: countMissing([...graphKeys], layoutKeys),
    removed: countMissing([...layoutKeys], graphKeys) + kind.changed.length,
  };
}
