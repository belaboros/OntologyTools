// The open document's state and the commands on it (spec 0001 FR-14, FR-17, FR-19, FR-22; spec 0002
// FR-2, FR-8 - FR-12). State is an immutable value; every command returns a new one. Each visibility
// level has its own layout, saved baseline and undo/redo stack (history.ts), built the first time the
// level is shown; the frame choices of all levels are one value (ADR-1013).
import { EMPTY_FRAME_TREE, settleFrames, visibleGraph, type DiagramGraph, type DroppedFrame, type FrameChoices, type Layout, type Level, type LevelFrames, type SettledFrames, type VisibleGraph } from "../model/index.ts";
import {
  fileLayout,
  levelLayout,
  parseLayout,
  readDocument,
  readFrames,
  reloadLevel,
  serializeLayout,
  type LevelFiles,
  type LevelLayout,
  type LevelOrigin,
  type LoadOptions,
  type ParseError,
} from "../codec/index.ts";

import { BUILD_BANNERS, conflictBanners, levelBanners, levelName, mergeBanner, withoutBanners, type Banner, type BannerKind } from "./banners.ts";
import { pruneSelection, type Selection } from "./selection.ts";

export type { Banner, BannerKind, Selection };

/** A layout with the frame choices it was made for. */
export interface Snapshot {
  layout: Layout;
  frames: FrameChoices;
}

/** What going back over a frame step changes besides the level's own layout (ADR-1013). */
export interface FrameStep {
  /** The choices of the level to put back. */
  own: LevelFrames | undefined;
  /** Choices of other levels that the step had dropped. */
  restored: DroppedFrame[];
  /** Per other level: the layout the step left there, and the one to go back to. */
  others: Partial<Record<Level, { from: Layout; to: Snapshot }>>;
}

export interface HistoryStep extends Snapshot {
  /** Only for a frame command; a layout edit changes nothing else. */
  change?: FrameStep;
}

export interface LevelState {
  layout: Layout;
  /** The level's layout as last saved (its file), serialised; "" for a derived or auto layout. */
  savedLayoutText: string;
  history: { past: HistoryStep[]; future: HistoryStep[] };
  origin: LevelOrigin;
}

export interface SessionState {
  path: string;
  text: string;
  /** Undefined when the file did not parse on open (FR-22: error and source, no diagram). */
  graph: DiagramGraph | undefined;
  parseError?: ParseError;
  /** The level shown. */
  level: Level;
  /** State of every level shown so far in this session. */
  levels: Partial<Record<Level, LevelState>>;
  /** The user's frame choices of all levels, settled, also of levels not shown yet (ADR-1013). */
  frames: FrameChoices;
  /** Text of each level's layout file as last read or saved. */
  files: LevelFiles;
  selection?: Selection;
  banners: Banner[];
}

const EMPTY: Layout = { nodes: {}, edges: {} };
export const ALL_LEVELS: readonly Level[] = [1, 2, 3, 4];
const OPEN_LEVEL: Level = 1;

export interface OpenInput {
  path: string;
  text: string;
  /** Text of each level's layout file that exists. */
  files?: LevelFiles | undefined;
}

/** The level's file layout, serialised, so a merge that changed anything shows as unsaved. */
function baseline(result: LevelLayout, fileText: string | undefined): string {
  if (result.origin !== "file" || fileText === undefined) return "";
  const parsed = parseLayout(fileText);
  return parsed.ok ? serializeLayout(parsed.layout, parsed.frames) : "";
}

interface BuiltLevel {
  state: LevelState;
  banners: Banner[];
}

function builtLevel(graph: DiagramGraph, level: Level, files: LevelFiles, result: LevelLayout): BuiltLevel {
  const state: LevelState = { layout: result.layout, savedLayoutText: baseline(result, files[level]), history: { past: [], future: [] }, origin: result.origin };
  return { state, banners: [...levelBanners(level, result), ...conflictBanners(graph, readFrames(graph, files), [level])] };
}

async function buildLevel(graph: DiagramGraph, level: Level, files: LevelFiles, options: LoadOptions, frames: FrameChoices): Promise<BuiltLevel> {
  return builtLevel(graph, level, files, await levelLayout(graph, level, files, options, frames));
}

const withBuilt = (state: SessionState, level: Level, built: BuiltLevel): SessionState => ({
  ...state,
  levels: { ...state.levels, [level]: built.state },
  banners: [...withoutBanners(state.banners, BUILD_BANNERS, level), ...built.banners],
});

/** Builds the levels more detailed than the shown one that have a valid file and were not shown yet. */
export function withFileLevels(state: SessionState, graph: DiagramGraph, options: LoadOptions): SessionState {
  let next = state;
  for (const level of ALL_LEVELS) {
    if (level <= state.level || state.levels[level]) continue;
    const result = fileLayout(graph, level, state.files, options, state.frames);
    if (result) next = withBuilt(next, level, builtLevel(graph, level, state.files, result));
  }
  return next;
}

export async function openSession(input: OpenInput, options: LoadOptions): Promise<SessionState> {
  const files = input.files ?? {};
  const base = { path: input.path, text: input.text, level: OPEN_LEVEL, files, levels: {}, frames: {} };
  const doc = readDocument(input.text);
  if ("parseError" in doc) return { ...base, graph: undefined, parseError: doc.parseError, banners: [] };
  const frames = readFrames(doc.graph, files).choices;
  const built = await buildLevel(doc.graph, OPEN_LEVEL, files, options, frames);
  return { ...base, graph: doc.graph, frames, levels: { [OPEN_LEVEL]: built.state }, banners: built.banners };
}

export const levelState = (state: SessionState, level: Level = state.level): LevelState | undefined => state.levels[level];
export const currentLayout = (state: SessionState): Layout => levelState(state)?.layout ?? EMPTY;

/** The graph drawn at a level, with the user's frames (ADR-1013); empty when the file did not parse. */
export const visibleAt = (state: SessionState, level: Level = state.level): VisibleGraph =>
  state.graph ? visibleGraph(state.graph, level, state.frames) : { nodes: [], edges: [], frames: EMPTY_FRAME_TREE };

const withSelection = (state: SessionState, selection: Selection | undefined): SessionState =>
  selection ? { ...state, selection } : { ...state, selection: undefined };

/** Drops selected shapes and edges that are not visible at the level shown. */
export const withPrunedSelection = (state: SessionState): SessionState =>
  state.graph ? withSelection(state, pruneSelection(state.selection, visibleAt(state))) : state;

/** Shows a level, building its layout the first time (FR-8, FR-9); other levels keep their state. */
export async function showLevel(state: SessionState, level: Level, options: LoadOptions): Promise<SessionState> {
  if (level === state.level && (state.levels[level] || !state.graph)) return state;
  let next: SessionState = { ...state, level, banners: withoutBanners(state.banners, ["hidden"]) };
  if (state.graph && !state.levels[level]) {
    next = withBuilt(next, level, await buildLevel(state.graph, level, state.files, options, state.frames));
  }
  return withPrunedSelection(next);
}

export const layoutText = (state: SessionState, level: Level = state.level): string => serializeLayout(levelState(state, level)?.layout ?? EMPTY, state.frames[level]);

function levelUnsaved(state: SessionState, level: Level): boolean {
  const ls = state.levels[level];
  return state.graph !== undefined && ls !== undefined && layoutText(state, level) !== ls.savedLayoutText;
}

/** Levels with unsaved changes, in level order (FR-10, FR-11). */
export const unsavedLevels = (state: SessionState): Level[] => ALL_LEVELS.filter((level) => levelUnsaved(state, level));

/** With a level: whether that level is unsaved; without: whether any level is (FR-10). */
export const isUnsaved = (state: SessionState, level?: Level): boolean =>
  level === undefined ? unsavedLevels(state).length > 0 : levelUnsaved(state, level);

/** Records a successful save of one level (FR-11): its baseline and file text are the saved text. */
export function markSaved(state: SessionState, level: Level, savedText: string): SessionState {
  const ls = state.levels[level];
  if (!ls) return state;
  return {
    ...state,
    levels: { ...state.levels, [level]: { ...ls, savedLayoutText: savedText, origin: "file" } },
    files: { ...state.files, [level]: savedText },
    banners: withoutBanners(state.banners, ["save-failed", ...BUILD_BANNERS], level),
  };
}

/** Records a failed save of one level; that level stays unsaved (NFR reliability). */
export function saveFailed(state: SessionState, level: Level, reason: string): SessionState {
  const banner: Banner = { kind: "save-failed", level, message: `Save of ${levelName(level)} failed: ${reason}` };
  return { ...state, banners: [...withoutBanners(state.banners, ["save-failed"], level), banner] };
}

/** Sets the selection; a new selection also clears the hidden-element message (FR-6). */
export function select(state: SessionState, selection: Selection | undefined): SessionState {
  return withSelection({ ...state, banners: withoutBanners(state.banners, ["hidden"]) }, selection);
}

/**
 * A click on a source line that defines `key` (spec 0001 FR-21; spec 0002 FR-6): a shape visible at
 * the level shown is selected; a shape hidden at it selects nothing and shows a message naming the
 * lowest level at which it is visible, without switching levels; any other element is selected for
 * its details.
 */
export function selectFromSource(state: SessionState, key: string): SessionState {
  const node = state.graph?.nodes.find((n) => n.key === key);
  if (!node) return select(state, { kind: "element", key });
  if (node.level <= state.level) return select(state, { kind: "nodes", keys: [key] });
  const message = `${node.label} is not shown at ${levelName(state.level)}. It is visible from ${levelName(node.level)} on.`;
  return { ...state, selection: undefined, banners: [...withoutBanners(state.banners, ["hidden"]), { kind: "hidden", message }] };
}

export function dismissBanner(state: SessionState, kind: BannerKind): SessionState {
  return { ...state, banners: withoutBanners(state.banners, [kind]) };
}

export function fileDeleted(state: SessionState): SessionState {
  const message = "The ontology file was deleted or moved. The last diagram stays; saving the layout works while the folder exists.";
  return { ...state, banners: [...withoutBanners(state.banners, ["deleted"]), { kind: "deleted", message }] };
}

function reloadedLevels(state: SessionState, graph: DiagramGraph, settled: SettledFrames, options: LoadOptions): { levels: SessionState["levels"]; banners: Banner[] } {
  const levels: SessionState["levels"] = {};
  const banners: Banner[] = [];
  for (const level of ALL_LEVELS) {
    const ls = state.levels[level];
    if (!ls) continue;
    const result = reloadLevel(graph, level, ls.layout, options, { ...settled, before: state.frames });
    levels[level] = { ...ls, layout: result.layout, history: { past: [], future: [] } };
    banners.push(...mergeBanner(level, result.report));
  }
  // A changed ontology can give a grid a part that a more detailed level has in a frame (spec 0021 FR-12).
  return { levels, banners: [...banners, ...conflictBanners(graph, settled, ALL_LEVELS)] };
}

/** Reloads changed text, re-merging every loaded level (FR-19); a parse error keeps the last diagram. */
export async function reloadSession(state: SessionState, text: string, options: LoadOptions): Promise<SessionState> {
  const kept = withoutBanners(state.banners, ["parse-error", "merge", "deleted"]);
  if (!state.graph) {
    const opened = await openSession({ path: state.path, text, files: state.files }, options);
    return { ...opened, banners: [...kept, ...opened.banners] };
  }
  const doc = readDocument(text);
  if ("parseError" in doc) {
    const message = `The file no longer parses (line ${doc.parseError.line}): ${doc.parseError.message}`;
    return { ...state, text, banners: [...kept, { kind: "parse-error", message }] };
  }
  const settled = settleFrames(doc.graph, state.frames);
  const { levels, banners } = reloadedLevels(state, doc.graph, settled, options);
  const older = kept.filter((b) => !banners.some((n) => n.kind === b.kind && n.level === b.level));
  const next: SessionState = { ...state, text, graph: doc.graph, frames: settled.choices, parseError: undefined, levels, banners: [...older, ...banners] };
  const lost = next.selection?.kind === "element" && !doc.graph.details.has(next.selection.key);
  return lost ? withSelection(next, undefined) : withPrunedSelection(next);
}
