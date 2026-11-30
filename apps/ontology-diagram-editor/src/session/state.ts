// The open document's state and the commands on it (spec 0001 FR-14, FR-17, FR-19, FR-22; spec 0002
// FR-2, FR-8 - FR-12). State is an immutable value; every command returns a new one. Each visibility
// level has its own layout, saved baseline and undo/redo stack of layout snapshots, built the first
// time the level is shown; layout commands act on the level shown.
import { levelLabel, visibleGraph, type DiagramGraph, type Layout, type Level } from "../model/index.ts";
import {
  levelLayout,
  parseLayout,
  readDocument,
  reloadLevel,
  serializeLayout,
  type LevelFiles,
  type LevelLayout,
  type LevelOrigin,
  type LoadOptions,
  type LoadReport,
  type ParseError,
} from "../codec/index.ts";
import { autoLayout } from "../autolayout/index.ts";

import { pruneSelection, type Selection } from "./selection.ts";

export type { Selection };

export type BannerKind = "merge" | "parse-error" | "layout-ignored" | "save-failed" | "deleted" | "hidden";

export interface Banner {
  kind: BannerKind;
  message: string;
  /** The level a merge, ignored-file or save banner is about. */
  level?: Level;
}

export interface LevelState {
  layout: Layout;
  /** The level's layout as last saved (its file), serialised; "" for a derived or auto layout. */
  savedLayoutText: string;
  history: { past: Layout[]; future: Layout[] };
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
  /** Text of each level's layout file as last read or saved. */
  files: LevelFiles;
  selection?: Selection;
  banners: Banner[];
}

const EMPTY: Layout = { nodes: {}, edges: {} };
const ALL_LEVELS: readonly Level[] = [1, 2, 3, 4];
const OPEN_LEVEL: Level = 1;

export interface OpenInput {
  path: string;
  text: string;
  /** Text of each level's layout file that exists. */
  files?: LevelFiles | undefined;
}

const levelName = (level: Level) => `level ${level} (${levelLabel(level).split(": ")[1]})`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function mergeBanner(level: Level, report: LoadReport): Banner[] {
  if (!report.added && !report.removed) return [];
  return [{ kind: "merge", level, message: `${capital(levelName(level))}: ${report.added} new, ${report.removed} removed` }];
}

function levelBanners(level: Level, result: LevelLayout): Banner[] {
  if (result.problem) {
    return [{ kind: "layout-ignored", level, message: `The ${levelName(level)} layout file was ignored: ${result.problem} It is overwritten only when you save that level.` }];
  }
  return result.origin === "file" ? mergeBanner(level, result.report) : [];
}

/** The level's file layout, serialised, so a merge that changed anything shows as unsaved. */
function baseline(result: LevelLayout, fileText: string | undefined): string {
  if (result.origin !== "file" || fileText === undefined) return "";
  const parsed = parseLayout(fileText);
  return parsed.ok ? serializeLayout(parsed.layout) : "";
}

async function buildLevel(graph: DiagramGraph, level: Level, files: LevelFiles, options: LoadOptions): Promise<{ state: LevelState; banners: Banner[] }> {
  const result = await levelLayout(graph, level, files, options);
  const state: LevelState = { layout: result.layout, savedLayoutText: baseline(result, files[level]), history: { past: [], future: [] }, origin: result.origin };
  return { state, banners: levelBanners(level, result) };
}

export async function openSession(input: OpenInput, options: LoadOptions): Promise<SessionState> {
  const files = input.files ?? {};
  const base = { path: input.path, text: input.text, level: OPEN_LEVEL, files, levels: {} };
  const doc = readDocument(input.text);
  if ("parseError" in doc) return { ...base, graph: undefined, parseError: doc.parseError, banners: [] };
  const built = await buildLevel(doc.graph, OPEN_LEVEL, files, options);
  return { ...base, graph: doc.graph, levels: { [OPEN_LEVEL]: built.state }, banners: built.banners };
}

export const levelState = (state: SessionState, level: Level = state.level): LevelState | undefined => state.levels[level];
export const currentLayout = (state: SessionState): Layout => levelState(state)?.layout ?? EMPTY;

const withoutBanners = (banners: Banner[], kinds: BannerKind[], level?: Level) =>
  banners.filter((b) => !kinds.includes(b.kind) || (level !== undefined && b.level !== level));

/** Drops selected shapes and edges that are not visible at the level shown. */
function prunedSelection(state: SessionState): Selection | undefined {
  return state.graph ? pruneSelection(state.selection, visibleGraph(state.graph, state.level)) : state.selection;
}

const withSelection = (state: SessionState, selection: Selection | undefined): SessionState =>
  selection ? { ...state, selection } : { ...state, selection: undefined };

/** Shows a level, building its layout the first time (FR-8, FR-9); other levels keep their state. */
export async function showLevel(state: SessionState, level: Level, options: LoadOptions): Promise<SessionState> {
  if (level === state.level && (state.levels[level] || !state.graph)) return state;
  let next: SessionState = { ...state, level, banners: withoutBanners(state.banners, ["hidden"]) };
  if (state.graph && !state.levels[level]) {
    const built = await buildLevel(state.graph, level, state.files, options);
    next = { ...next, levels: { ...state.levels, [level]: built.state }, banners: [...withoutBanners(next.banners, ["merge", "layout-ignored"], level), ...built.banners] };
  }
  return withSelection(next, prunedSelection(next));
}

const sameDocument = (a: SessionState, b: SessionState) => a.path === b.path && a.graph === b.graph;

/**
 * Applies the result of an async showLevel, computed from an older state, to the latest state, so
 * edits made while it ran are kept (review T25). A result for another file or text is dropped; a
 * level built meanwhile is kept as it is.
 */
export function rebaseShowLevel(latest: SessionState, shown: SessionState): SessionState {
  if (!sameDocument(latest, shown)) return latest;
  const level = shown.level;
  const built = shown.levels[level];
  const existing = latest.levels[level];
  const fresh = existing === undefined && built !== undefined;
  const banners = fresh
    ? [...withoutBanners(latest.banners, ["hidden", "merge", "layout-ignored"], level), ...shown.banners.filter((b) => b.level === level && (b.kind === "merge" || b.kind === "layout-ignored"))]
    : withoutBanners(latest.banners, ["hidden"]);
  const next: SessionState = { ...latest, level, levels: { ...latest.levels, [level]: existing ?? built }, banners };
  return withSelection(next, prunedSelection(next));
}

/** Applies an async auto-layout of `before` to the latest state as one more undo step (review T25). */
export function rebaseAutoLayout(latest: SessionState, before: SessionState, result: SessionState): SessionState {
  if (latest === before) return result;
  if (!sameDocument(latest, before) || latest.level !== before.level) return latest;
  const layout = currentLayout(result);
  return applyEdit(latest, () => layout);
}

export const layoutText = (state: SessionState, level: Level = state.level): string => serializeLayout(levelState(state, level)?.layout ?? EMPTY);

function levelUnsaved(state: SessionState, level: Level): boolean {
  const ls = state.levels[level];
  return state.graph !== undefined && ls !== undefined && serializeLayout(ls.layout) !== ls.savedLayoutText;
}

/** Levels with unsaved changes, in level order (FR-10, FR-11). */
export const unsavedLevels = (state: SessionState): Level[] => ALL_LEVELS.filter((level) => levelUnsaved(state, level));

/** With a level: whether that level is unsaved; without: whether any level is (FR-10). */
export const isUnsaved = (state: SessionState, level?: Level): boolean =>
  level === undefined ? unsavedLevels(state).length > 0 : levelUnsaved(state, level);

export const canUndo = (state: SessionState): boolean => (levelState(state)?.history.past.length ?? 0) > 0;
export const canRedo = (state: SessionState): boolean => (levelState(state)?.history.future.length ?? 0) > 0;

function withLevel(state: SessionState, change: (ls: LevelState) => LevelState): SessionState {
  const ls = levelState(state);
  if (!ls) return state;
  const next = change(ls);
  return next === ls ? state : { ...state, levels: { ...state.levels, [state.level]: next } };
}

/** Applies one layout edit to the level shown as one undo step; an edit that changes nothing is ignored. */
export function applyEdit(state: SessionState, edit: (layout: Layout) => Layout): SessionState {
  return withLevel(state, (ls) => {
    const next = edit(ls.layout);
    if (next === ls.layout || serializeLayout(next) === serializeLayout(ls.layout)) return ls;
    return { ...ls, layout: next, history: { past: [...ls.history.past, ls.layout], future: [] } };
  });
}

/** Auto-layout of the elements visible at the level shown (FR-12): one undo step of that level. */
export async function autoLayoutSession(state: SessionState, options: LoadOptions): Promise<SessionState> {
  if (!state.graph || !levelState(state)) return state;
  const next = await autoLayout(visibleGraph(state.graph, state.level), options);
  return applyEdit(state, () => next);
}

export function undo(state: SessionState): SessionState {
  return withLevel(state, (ls) => {
    const previous = ls.history.past.at(-1);
    if (!previous) return ls;
    return { ...ls, layout: previous, history: { past: ls.history.past.slice(0, -1), future: [ls.layout, ...ls.history.future] } };
  });
}

export function redo(state: SessionState): SessionState {
  return withLevel(state, (ls) => {
    const next = ls.history.future[0];
    if (!next) return ls;
    return { ...ls, layout: next, history: { past: [...ls.history.past, ls.layout], future: ls.history.future.slice(1) } };
  });
}

/** Records a successful save of one level (FR-11): its baseline and file text are the saved text. */
export function markSaved(state: SessionState, level: Level, savedText: string): SessionState {
  const ls = state.levels[level];
  if (!ls) return state;
  return {
    ...state,
    levels: { ...state.levels, [level]: { ...ls, savedLayoutText: savedText, origin: "file" } },
    files: { ...state.files, [level]: savedText },
    banners: withoutBanners(state.banners, ["save-failed", "layout-ignored", "merge"], level),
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

function reloadedLevels(state: SessionState, graph: DiagramGraph, options: LoadOptions): { levels: SessionState["levels"]; banners: Banner[] } {
  const levels: SessionState["levels"] = {};
  const banners: Banner[] = [];
  for (const level of ALL_LEVELS) {
    const ls = state.levels[level];
    if (!ls) continue;
    const result = reloadLevel(graph, level, ls.layout, options);
    levels[level] = { ...ls, layout: result.layout, history: { past: [], future: [] } };
    banners.push(...mergeBanner(level, result.report));
  }
  return { levels, banners };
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
  const { levels, banners } = reloadedLevels(state, doc.graph, options);
  const next: SessionState = { ...state, text, graph: doc.graph, parseError: undefined, levels, banners: [...kept, ...banners] };
  const lost = next.selection?.kind === "element" && !doc.graph.details.has(next.selection.key);
  return withSelection(next, lost ? undefined : prunedSelection(next));
}
