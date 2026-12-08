// The layout of one visibility level (spec 0002 FR-8, FR-9, ADR-1004): its own file merged against
// the level's visible graph; else derived from the nearest higher, then nearest lower level that
// has a valid file (only the entries of visible elements are kept, the rest is placed around them);
// else an auto-layout of the visible elements only.
import { isEmptyLevel, settleFrames, visibleGraph, type DiagramGraph, type DroppedFrame, type FrameChoices, type Layout, type Level, type SettledFrames, type VisibleGraph } from "../model/index.ts";
import { readOntology, type ParseError } from "../reader/index.ts";
import { autoLayout, type Release } from "../autolayout/index.ts";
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

/** What the valid files of all levels define about frames and grids, as written (not settled; ADR-1013). */
export function fileChoices(files: LevelFiles): FrameChoices {
  const choices: FrameChoices = {};
  for (const level of [1, 2, 3, 4] as const) {
    const text = files[level];
    const parsed = text === undefined ? undefined : parseLayout(text);
    if (parsed?.ok && !isEmptyLevel(parsed.frames)) choices[level] = parsed.frames;
  }
  return choices;
}

/** Levels to derive from, nearest first: higher levels, then lower ones. */
function donorOrder(level: Level): Level[] {
  const all: Level[] = [1, 2, 3, 4];
  return [...all.filter((l) => l > level), ...all.filter((l) => l < level).reverse()];
}

function onlyKeys(layout: Layout, nodeKeys: Set<string>, edgeKeys: Set<string>): Layout {
  const nodes = Object.fromEntries(Object.entries(layout.nodes).filter(([k]) => nodeKeys.has(k)));
  const edges = Object.fromEntries(Object.entries(layout.edges).filter(([k]) => edgeKeys.has(k)));
  const part: Layout = { nodes, edges };
  const frames = layout.frames?.filter((k) => nodeKeys.has(k));
  const grids = Object.entries(layout.grids ?? {}).filter(([k]) => nodeKeys.has(k));
  if (frames?.length) part.frames = frames;
  if (grids.length) part.grids = Object.fromEntries(grids.map(([k, bars]) => [k, bars.filter((bar) => nodeKeys.has(bar))]));
  return part;
}

function layoutOptions(options: LoadOptions) {
  const base = { guide: options.guide, measure: options.measure };
  return options.elk ? { ...base, elk: options.elk } : base;
}

/** Member -> owner at a level, as the choices say; the less detailed level wins. */
function ownersAt(level: Level, choices: FrameChoices): Map<string, string> {
  const owners = new Map<string, string>();
  for (const at of ([1, 2, 3, 4] as const).filter((l) => l <= level)) {
    for (const [owner, members] of Object.entries(choices[at]?.members ?? {})) {
      for (const member of members) if (!owners.has(member)) owners.set(member, owner);
    }
  }
  return owners;
}

/** The nearest frame around `member` in `owners` that is still drawn as one. */
function nearestFrame(member: string, owners: ReadonlyMap<string, string>, frames: ReadonlySet<string>): string | undefined {
  const seen = new Set<string>();
  let owner = owners.get(member);
  while (owner !== undefined && !frames.has(owner) && !seen.has(owner)) {
    seen.add(owner);
    owner = owners.get(owner);
  }
  return owner !== undefined && frames.has(owner) ? owner : undefined;
}

/** Shapes that a layout made at level `madeAt` with the choices `before` shows in a frame, but that have none now. */
function releasedFrom(visible: VisibleGraph, madeAt: Level, before: FrameChoices): Release[] {
  const owners = ownersAt(madeAt, before);
  const frames = new Set(visible.frames.frames.map((f) => f.key));
  return [...owners.keys()].flatMap((member) => {
    const from = visible.frames.parent.has(member) ? undefined : nearestFrame(member, owners, frames);
    return from === undefined ? [] : [{ member, from }];
  });
}

function derived(visible: VisibleGraph, level: Level, files: LevelFiles, options: LoadOptions): LevelLayout | undefined {
  const nodeKeys = new Set(visible.nodes.map((n) => n.key));
  const edgeKeys = new Set(visible.edges.map((e) => e.key));
  for (const donor of donorOrder(level)) {
    const text = files[donor];
    const parsed = text === undefined ? undefined : parseLayout(text);
    if (!parsed?.ok) continue;
    const merged = mergeLayout(visible, onlyKeys(parsed.layout, nodeKeys, edgeKeys), { guide: options.guide, measure: options.measure, released: releasedFrom(visible, donor, fileChoices(files)) });
    return { layout: merged.layout, report: { added: 0, removed: 0 }, origin: "derived", derivedFrom: donor };
  }
  return undefined;
}

const withProblem = (result: LevelLayout, problem: string | undefined): LevelLayout => (problem ? { ...result, problem } : result);

/** The frame choices of all files, settled against the graph (ADR-1013). */
export const readFrames = (graph: DiagramGraph, files: LevelFiles): SettledFrames => settleFrames(graph, fileChoices(files));

/** How many choices defined at `level` no longer apply; they count as removed (spec 0019 FR-12). */
const staleAt = (level: Level, dropped: readonly DroppedFrame[]): number => dropped.filter((d) => d.level === level && d.reason === "stale").length;


/**
 * The layout of a level that has a valid file, without waiting; undefined for any other level.
 * `frames` are the settled choices to draw it with (default: those of the files).
 */
export function fileLayout(graph: DiagramGraph, level: Level, files: LevelFiles, options: LoadOptions, frames?: FrameChoices): LevelLayout | undefined {
  const own = files[level];
  const parsed = own === undefined ? undefined : parseLayout(own);
  if (!parsed?.ok) return undefined;
  const settled = readFrames(graph, files);
  const merged = reloadLevel(graph, level, parsed.layout, options, { choices: frames ?? settled.choices, dropped: settled.dropped, before: fileChoices(files) });
  return { ...merged, origin: "file" };
}

function fileProblem(text: string | undefined): string | undefined {
  const parsed = text === undefined ? undefined : parseLayout(text);
  return parsed && !parsed.ok ? parsed.problem : undefined;
}

export async function levelLayout(graph: DiagramGraph, level: Level, files: LevelFiles, options: LoadOptions, frames?: FrameChoices): Promise<LevelLayout> {
  const own = fileLayout(graph, level, files, options, frames);
  if (own) return own;
  const problem = fileProblem(files[level]);
  const visible = visibleGraph(graph, level, frames ?? readFrames(graph, files).choices);
  const fromOther = derived(visible, level, files, options);
  if (fromOther) return withProblem(fromOther, problem);
  const layout = await autoLayout(visible, layoutOptions(options));
  return withProblem({ layout, report: { added: 0, removed: 0 }, origin: "auto" }, problem);
}

/** Settled choices, and the ones the layout to merge was made with. */
export interface ReloadFrames extends SettledFrames {
  before?: FrameChoices;
}

/**
 * Re-merges a level's in-memory layout against a changed graph (spec 0001 FR-19, per level), with the
 * choices settled against that graph.
 */
export function reloadLevel(graph: DiagramGraph, level: Level, current: Layout, options: LoadOptions, settled: ReloadFrames = { choices: {}, dropped: [] }): { layout: Layout; report: LoadReport } {
  const visible = visibleGraph(graph, level, settled.choices);
  const released = releasedFrom(visible, level, settled.before ?? {});
  const merged = mergeLayout(visible, current, { guide: options.guide, measure: options.measure, released });
  return { layout: merged.layout, report: { added: merged.added, removed: merged.removed + staleAt(level, settled.dropped) } };
}
