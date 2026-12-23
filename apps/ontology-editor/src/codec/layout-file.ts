// Layout file format v7 (ADR-1003, ADR-1022): sorted keys at every level, integer coordinates,
// 2-space indent, points written inline, trailing newline, so an unchanged layout gives identical
// bytes. `nodes` holds plain shapes, `frames` the box of every frame shown at the level with what
// the level defines (`made` and its added `members`, one line each; spec 0019 FR-11), and `grids` the same
// for crossing grids (grid-entries.ts). In memory the boxes are in `Layout.nodes`, `Layout.frames` and
// `Layout.grids` say what they are, and the choices are a separate `LevelFrames`. Versions 1 (no frames),
// 2 (frame boxes only, without any choices), 3 (no grids), 4 (grids with grey text only), 5 (no placed
// ends of arrows) and 6 (no right-angled routes) still read.
import { BENDS, SIDES, type Box, type EdgeRoute, type GridChoice, type Layout, type LevelFrames, type PlacedEnd, type PlacedEnds, type Point } from "../model/index.ts";
import { gridJson, toGrid, toGridV4, type GridEntry } from "./grid-entries.ts";
import { boxJson, entries, int, isInt, isObject, isStringList, toBox, write, type Json, type JsonObject } from "./json.ts";

/** The app's former name, because saved files have it (root ADR-1028). */
export const LAYOUT_FORMAT = "ontology-diagram-editor/layout";
export const LAYOUT_VERSION = 7;
const READABLE_VERSIONS: readonly unknown[] = [1, 2, 3, 4, 5, 6, 7];

function placedJson({ source, target }: PlacedEnds): JsonObject {
  const json: JsonObject = {};
  if (source) json.source = { side: source.side, at: source.at };
  if (target) json.target = { side: target.side, at: target.at };
  return json;
}

function routeJson(route: EdgeRoute): Json {
  const json: JsonObject = { points: route.points.map(([x, y]) => [int(x), int(y)]) };
  if (route.label) json.label = { dx: int(route.label.dx), dy: int(route.label.dy) };
  if (route.placed) json.placed = placedJson(route.placed);
  if (route.bends) json.bends = route.bends;
  return json;
}

/** A frame's box with what this level defines of it. */
function frameJson(box: Box, key: string, frames: LevelFrames | undefined): Json {
  const json: JsonObject = boxJson(box);
  if (frames?.made.includes(key)) json.made = true;
  const members = frames?.members[key];
  if (members?.length) json.members = [...members].sort();
  return json;
}

/** The section `grids`; a grid's bars and headings have no other entry. */
function gridsJson(layout: Layout, levelFrames: LevelFrames | undefined): JsonObject {
  const json: JsonObject = {};
  for (const [key, bars] of Object.entries(layout.grids ?? {})) {
    const box = layout.nodes[key];
    const choice = levelFrames?.grids?.[key];
    if (box) json[key] = gridJson(choice ? { box, bars, choice } : { box, bars });
  }
  return json;
}

/** The file text of a level: its layout and the frame and grid choices defined at it. */
export function serializeLayout(layout: Layout, levelFrames?: LevelFrames): string {
  const frameKeys = new Set(layout.frames ?? []);
  const inGrids = new Set(Object.entries(layout.grids ?? {}).flatMap(([grid, bars]) => [grid, ...bars]));
  const nodes: JsonObject = {};
  const frames: JsonObject = {};
  for (const [key, b] of Object.entries(layout.nodes)) {
    if (frameKeys.has(key)) frames[key] = frameJson(b, key, levelFrames);
    else if (!inGrids.has(key)) nodes[key] = boxJson(b);
  }
  const edges: JsonObject = {};
  for (const [key, route] of Object.entries(layout.edges)) edges[key] = routeJson(route);
  return write({ format: LAYOUT_FORMAT, version: LAYOUT_VERSION, nodes, frames, grids: gridsJson(layout, levelFrames), edges }) + "\n";
}

export type ParsedLayout = { ok: true; layout: Layout; frames: LevelFrames } | { ok: false; problem: string };

interface FrameEntry {
  box: Box;
  made: boolean;
  members: string[];
}

function toFrame(value: unknown): FrameEntry | undefined {
  const box = toBox(value);
  if (!box || !isObject(value)) return undefined;
  const { made = false, members = [] } = value;
  return typeof made === "boolean" && isStringList(members) ? { box, made, members } : undefined;
}

/** A v2 frame entry is a box only (ADR-1012). */
function toFrameBox(value: unknown): FrameEntry | undefined {
  const box = toBox(value);
  return box && { box, made: false, members: [] };
}

function frameEntries(json: Record<string, unknown>): Record<string, FrameEntry> | undefined {
  if (json.version === 1) return {};
  return entries(json.frames, json.version === 2 ? toFrameBox : toFrame);
}

/** Grids exist since v4, their class shapes since v5. */
function gridEntries(json: Record<string, unknown>): Record<string, GridEntry> | undefined {
  if (json.version === 4) return entries(json.grids, toGridV4);
  return Number(json.version) >= 5 ? entries(json.grids, toGrid) : {};
}

function toPoint(value: unknown): Point | undefined {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(isInt)) return undefined;
  return [int(value[0] as number), int(value[1] as number)];
}

function toRoute(value: unknown): EdgeRoute | undefined {
  if (!isObject(value) || !Array.isArray(value.points) || value.points.length < 2) return undefined;
  const points = value.points.map(toPoint);
  if (points.some((p) => !p)) return undefined;
  const route: EdgeRoute = { points: points as Point[] };
  if (value.label !== undefined) {
    if (!isObject(value.label) || !isInt(value.label.dx) || !isInt(value.label.dy)) return undefined;
    route.label = { dx: int(value.label.dx), dy: int(value.label.dy) };
  }
  return route;
}

function toPlacedEnd(value: unknown): PlacedEnd | undefined {
  if (!isObject(value)) return undefined;
  const side = SIDES.find((s) => s === value.side);
  const { at } = value;
  return side && typeof at === "number" && at >= 0 && at <= 1 ? { side, at } : undefined;
}

/** A route with its placed ends, which exist since v6; an invalid one makes the entry invalid. */
function toRouteWithEnds(value: unknown): EdgeRoute | undefined {
  const route = toRoute(value);
  const stored = isObject(value) ? value.placed : undefined;
  if (!route || stored === undefined) return route;
  if (!isObject(stored)) return undefined;
  const placed: PlacedEnds = {};
  for (const which of ["source", "target"] as const) {
    if (stored[which] === undefined) continue;
    const end = toPlacedEnd(stored[which]);
    if (!end) return undefined;
    placed[which] = end;
  }
  return Object.keys(placed).length ? { ...route, placed } : route;
}

/** A route that can be right-angled, since v7; an unknown value makes the entry invalid. */
function toRouteWithBends(value: unknown): EdgeRoute | undefined {
  const route = toRouteWithEnds(value);
  const stored = isObject(value) ? value.bends : undefined;
  if (!route || stored === undefined) return route;
  const bends = BENDS.find((b) => b === stored);
  return bends && { ...route, bends };
}

function toRouteOf(version: number): (value: unknown) => EdgeRoute | undefined {
  if (version >= 7) return toRouteWithBends;
  return version === 6 ? toRouteWithEnds : toRoute;
}

export function parseLayout(text: string): ParsedLayout {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, problem: "The layout file is not valid JSON." };
  }
  if (!isObject(json)) return { ok: false, problem: "The layout file is not a JSON object." };
  if (json.format !== LAYOUT_FORMAT) return { ok: false, problem: `The layout file has an unknown format (${String(json.format)}).` };
  if (!READABLE_VERSIONS.includes(json.version)) return { ok: false, problem: `The layout file has an unknown version ${String(json.version)}.` };
  return parseSections(json);
}

function parseSections(json: Record<string, unknown>): ParsedLayout {
  const nodes = entries(json.nodes, toBox);
  const edges = entries(json.edges, toRouteOf(Number(json.version)));
  const frames = frameEntries(json);
  const grids = gridEntries(json);
  if (!nodes || !edges || !frames || !grids) return { ok: false, problem: "The layout file has invalid node, frame, grid or edge entries." };
  if (Object.keys(frames).some((k) => k in nodes)) return { ok: false, problem: "The layout file has a key in both nodes and frames." };
  if (Object.keys(grids).some((k) => k in nodes)) return { ok: false, problem: "The layout file has a key in both nodes and grids." };
  return { ok: true, layout: toLayout({ nodes, frames, grids, edges }), frames: toLevelFrames(frames, grids) };
}

interface Sections {
  nodes: Record<string, Box>;
  frames: Record<string, FrameEntry>;
  grids: Record<string, GridEntry>;
  edges: Record<string, EdgeRoute>;
}

/** What the entries define at their level. */
function toLevelFrames(frames: Sections["frames"], grids: Sections["grids"]): LevelFrames {
  const keys = Object.keys(frames).sort();
  const members: LevelFrames["members"] = {};
  for (const k of keys) if (frames[k]!.members.length) members[k] = [...frames[k]!.members].sort();
  const chosen: Record<string, GridChoice> = {};
  for (const [k, { choice }] of Object.entries(grids)) if (choice) chosen[k] = choice;
  const made = keys.filter((k) => frames[k]!.made);
  return Object.keys(chosen).length ? { made, members, grids: chosen } : { made, members };
}

const boxesOf = (section: Record<string, { box: Box }>): [string, Box][] => Object.entries(section).map(([k, { box }]) => [k, box]);

/**
 * All boxes in `nodes`, with the lists that say which are frames and grids. A shape that is stored as both
 * counts as a frame here; which of the two it is, is settled with the choices (ADR-1015).
 */
function toLayout({ nodes, frames, grids, edges }: Sections): Layout {
  const layout: Layout = { nodes: { ...nodes, ...Object.fromEntries([...boxesOf(grids), ...boxesOf(frames)]) }, edges };
  const frameKeys = Object.keys(frames).sort();
  const gridKeys = Object.keys(grids).filter((k) => !(k in frames));
  if (frameKeys.length) layout.frames = frameKeys;
  // A bar that has a box of its own was stored as something else (a hand edit).
  if (gridKeys.length) layout.grids = Object.fromEntries(gridKeys.map((k) => [k, grids[k]!.bars.filter((bar) => !(bar in layout.nodes))]));
  return layout;
}
