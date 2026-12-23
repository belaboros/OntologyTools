// Visibility levels (spec 0002 FR-1 - FR-4): the four levels, their labels, and the one filter
// every consumer uses to get the diagram of a level, so hidden elements are never drawn, laid out,
// selected or saved.
import type { FrameChoices } from "./frame-choices.ts";
import { frameTree, type FrameTree } from "./frames.ts";
import type { DiagramEdge, DiagramNode, Level } from "./graph.ts";
import { linksAt, type GraphPart } from "./links.ts";

export const LEVELS: readonly { level: Level; label: string }[] = [
  { level: 1, label: "1: core" },
  { level: 2, label: "2: basic" },
  { level: 3, label: "3: detailed" },
  { level: 4, label: "4: technical" },
];

/** The level of an element without a (valid) level value. */
export const DEFAULT_LEVEL: Level = 4;

/** Values above 4 count as 4, below 1 as 1 (FR-1). */
export function clampLevel(value: number): Level {
  return Math.min(4, Math.max(1, Math.trunc(value))) as Level;
}

export const levelLabel = (level: Level): string => LEVELS[level - 1]!.label;

export interface VisibleGraph {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  /** Owners drawn as frames and their members. */
  frames: FrameTree;
}

/** The arrows that frames and grids hide: to a member, from a bar to its class, and behind a dot (spec 0021 FR-6). */
function hiddenBy(frames: FrameTree): (e: DiagramEdge) => boolean {
  const classOfBar = new Map<string, string>();
  const behindDots = new Set<string>();
  for (const { grid } of frames.frames) {
    if (!grid) continue;
    for (const bar of grid.columns) classOfBar.set(bar, grid.columnClass);
    for (const bar of grid.rows) classOfBar.set(bar, grid.rowClass);
    for (const { links } of grid.crossings) for (const link of links) behindDots.add(link.key);
  }
  const isMembership = (e: DiagramEdge) => frames.parent.get(e.source) === e.target || frames.parent.get(e.target) === e.source;
  return (e) => isMembership(e) || behindDots.has(e.key) || (e.kind === "type" && classOfBar.get(e.source) === e.target);
}

/**
 * The part of a graph drawn at `level`: nodes whose level <= it (FR-3), and edges whose ends are
 * both visible and whose own level, if any, is <= it (FR-4). Order is kept. `choices` are the user's
 * frames and grids, settled against this graph (ADR-1013, ADR-1015): every edge between an owner and its
 * direct member, of any kind and direction, is left out of `edges`, and so is what a grid shows itself.
 */
export function visibleGraph(graph: GraphPart, level: Level, choices: FrameChoices = {}): VisibleGraph {
  const part = linksAt(graph, level);
  const frames = frameTree(graph, level, choices, part);
  const isHidden = hiddenBy(frames);
  return { nodes: part.nodes, edges: frames.parent.size ? part.edges.filter((e) => !isHidden(e)) : part.edges, frames };
}
