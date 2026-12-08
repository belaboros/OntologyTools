// Merge a saved (or in-memory) layout with a possibly changed graph (FR-18, ADR-1003): keep what
// still exists, resize boxes to the design guide's size for their text (spec 0007 FR-10), fit the
// kept routes of changed boxes keeping their bend points (the others stay as saved, spec 0016 FR-7),
// place new elements without moving others, and count what is new and what was removed. An entry is
// kept only if its kind still matches (shape, frame, grid or bar of a grid; spec 0006 FR-12, spec 0021
// FR-8); otherwise it counts as removed and the element is placed as new. Frames and grids are
// never resized to their label, and bars are arranged in their grid.
import { boxKinds, EMPTY_FRAME_TREE, treeKinds, type BoxKind, type DiagramGraph, type FrameTree, type Layout } from "../model/index.ts";
import type { DesignGuide } from "../guide/index.ts";
import { formerBars, nodeSize, placeNew, type Release, type TextMeasurer } from "../autolayout/index.ts";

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

/** The plain shapes with the guide's size for their text. */
function resizedNodes(graph: MergeGraph, nodes: Layout["nodes"], kinds: ReadonlyMap<string, BoxKind>, options: MergeOptions): Layout["nodes"] {
  nodes = { ...nodes };
  for (const n of graph.nodes) {
    const box = nodes[n.key];
    if (!box || kinds.has(n.key)) continue;
    const size = nodeSize(n, options.guide, options.measure);
    if (changedWidth(box.w, size.w) || box.h !== size.h) nodes[n.key] = { ...box, ...size };
  }
  return nodes;
}

function countMissing(keys: string[], present: Set<string>): number {
  return keys.filter((k) => !present.has(k)).length;
}

interface SameKind {
  /** Boxes of the entries whose kind matches the graph; a bar has none in a file. */
  nodes: Layout["nodes"];
  kept: string[];
  changed: string[];
}

/** The entries whose kind matches what the graph draws, and the keys of the others. */
function sameKind(layout: Layout, kinds: ReadonlyMap<string, BoxKind>): SameKind {
  const same: SameKind = { nodes: {}, kept: [], changed: [] };
  for (const [key, kind] of boxKinds(layout)) {
    const matches = kind === (kinds.get(key) ?? "shape");
    (matches ? same.kept : same.changed).push(key);
    const box = layout.nodes[key];
    if (matches && box) same.nodes[key] = box;
  }
  return same;
}

export function mergeLayout(graph: MergeGraph, layout: Layout, options: MergeOptions): Merged {
  const tree = graph.frames ?? EMPTY_FRAME_TREE;
  const kinds = treeKinds(tree);
  const same = sameKind(layout, kinds);
  const nodes = resizedNodes(graph, same.nodes, kinds, options);
  const placed = placeNew(
    graph,
    { nodes, edges: layout.edges },
    { guide: options.guide, measure: options.measure, savedNodes: layout.nodes, released: options.released ?? [], near: formerBars(layout, tree) },
  );
  const graphKeys = new Set([...graph.nodes.map((n) => n.key), ...graph.edges.map((e) => e.key)]);
  const layoutKeys = new Set([...same.kept, ...Object.keys(layout.edges)]);
  return {
    layout: placed,
    added: countMissing([...graphKeys], layoutKeys),
    removed: countMissing([...layoutKeys], graphKeys) + same.changed.length,
  };
}
