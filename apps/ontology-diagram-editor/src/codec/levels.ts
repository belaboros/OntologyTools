// The layout of one visibility level (spec 0002 FR-8, FR-9, ADR-1004): its own file merged against
// the level's visible graph; else derived from the nearest higher, then nearest lower level that
// has a valid file (only the entries of visible elements are kept, the rest is placed around them);
// else an auto-layout of the visible elements only.
import { visibleGraph, type DiagramGraph, type Layout, type Level } from "../model/index.ts";
import { readOntology, type ParseError } from "../reader/index.ts";
import { autoLayout } from "../autolayout/index.ts";
import { parseLayout } from "./layout-file.ts";
import { mergeLayout } from "./merge.ts";
import type { LoadOptions, LoadReport } from "./load.ts";

/** Text of each level's layout file that exists. */
export type LevelFiles = Partial<Record<Level, string>>;

export type LevelOrigin = "file" | "derived" | "auto";

export interface LevelLayout {
  layout: Layout;
  /** What the merge found; non-zero only for a level shown from its own file. */
  report: LoadReport;
  origin: LevelOrigin;
  /** The level whose file a derived layout was taken from. */
  derivedFrom?: Level;
  /** Why the level's own file was ignored, if it was. */
  problem?: string;
}

export function readDocument(ttlText: string): { graph: DiagramGraph } | { parseError: ParseError } {
  const read = readOntology(ttlText);
  return read.ok ? { graph: read.graph } : { parseError: read.error };
}

/** Levels to derive from, nearest first: higher levels, then lower ones. */
function donorOrder(level: Level): Level[] {
  const all: Level[] = [1, 2, 3, 4];
  return [...all.filter((l) => l > level), ...all.filter((l) => l < level).reverse()];
}

function onlyKeys(layout: Layout, nodeKeys: Set<string>, edgeKeys: Set<string>): Layout {
  const nodes = Object.fromEntries(Object.entries(layout.nodes).filter(([k]) => nodeKeys.has(k)));
  const edges = Object.fromEntries(Object.entries(layout.edges).filter(([k]) => edgeKeys.has(k)));
  const frames = layout.frames?.filter((k) => nodeKeys.has(k));
  return frames?.length ? { nodes, edges, frames } : { nodes, edges };
}

function layoutOptions(options: LoadOptions) {
  const base = { guide: options.guide, measure: options.measure };
  return options.elk ? { ...base, elk: options.elk } : base;
}

function derived(visible: ReturnType<typeof visibleGraph>, level: Level, files: LevelFiles, options: LoadOptions): LevelLayout | undefined {
  const nodeKeys = new Set(visible.nodes.map((n) => n.key));
  const edgeKeys = new Set(visible.edges.map((e) => e.key));
  for (const donor of donorOrder(level)) {
    const text = files[donor];
    const parsed = text === undefined ? undefined : parseLayout(text);
    if (!parsed?.ok) continue;
    const merged = mergeLayout(visible, onlyKeys(parsed.layout, nodeKeys, edgeKeys), options);
    return { layout: merged.layout, report: { added: 0, removed: 0 }, origin: "derived", derivedFrom: donor };
  }
  return undefined;
}

const withProblem = (result: LevelLayout, problem: string | undefined): LevelLayout => (problem ? { ...result, problem } : result);

export async function levelLayout(graph: DiagramGraph, level: Level, files: LevelFiles, options: LoadOptions): Promise<LevelLayout> {
  const visible = visibleGraph(graph, level);
  const own = files[level];
  const parsed = own === undefined ? undefined : parseLayout(own);
  if (parsed?.ok) {
    const merged = mergeLayout(visible, parsed.layout, options);
    return { layout: merged.layout, report: { added: merged.added, removed: merged.removed }, origin: "file" };
  }
  const problem = parsed && !parsed.ok ? parsed.problem : undefined;
  const fromOther = derived(visible, level, files, options);
  if (fromOther) return withProblem(fromOther, problem);
  const layout = await autoLayout(visible, layoutOptions(options));
  return withProblem({ layout, report: { added: 0, removed: 0 }, origin: "auto" }, problem);
}

/** Re-merges a level's in-memory layout against a changed graph (spec 0001 FR-19, per level). */
export function reloadLevel(graph: DiagramGraph, level: Level, current: Layout, options: LoadOptions): { layout: Layout; report: LoadReport } {
  const merged = mergeLayout(visibleGraph(graph, level), current, options);
  return { layout: merged.layout, report: { added: merged.added, removed: merged.removed } };
}
