// Layout file format v3 (ADR-1003, ADR-1012): sorted keys at every level, integer coordinates,
// 2-space indent, points written inline, trailing newline, so an unchanged layout gives identical
// bytes. `nodes` holds plain shapes and `frames` the box of every frame shown at the level, with what
// the level defines: `made` and its added `members`, one line each (spec 0019 FR-11). In memory the
// boxes are in `Layout.nodes`, `Layout.frames` lists the frame keys, and the choices are a separate
// `LevelFrames`. Versions 1 (no frames) and 2 (frame boxes only) still read, without any choices.
import type { Box, EdgeRoute, Layout, LevelFrames, Point } from "../model/index.ts";

export const LAYOUT_FORMAT = "ontology-diagram-editor/layout";
export const LAYOUT_VERSION = 3;
const READABLE_VERSIONS: readonly unknown[] = [1, 2, 3];

type Json = number | string | boolean | Json[] | { [key: string]: Json };

const isNumberList = (value: Json[]) => value.every((v) => typeof v === "number");
const isInline = (value: Json[]) => isNumberList(value) || value.every((v) => Array.isArray(v) && isNumberList(v));

function write(value: Json, indent: string): string {
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (isInline(value)) return `[${value.map((v) => write(v, "")).join(", ")}]`;
    const inner = indent + "  ";
    return `[\n${value.map((v) => inner + write(v, inner)).join(",\n")}\n${indent}]`;
  }
  const keys = Object.keys(value).sort();
  if (!keys.length) return "{}";
  const inner = indent + "  ";
  return `{\n${keys.map((k) => `${inner}${JSON.stringify(k)}: ${write(value[k]!, inner)}`).join(",\n")}\n${indent}}`;
}

const int = Math.round;

function routeJson(route: EdgeRoute): Json {
  const json: { [key: string]: Json } = { points: route.points.map(([x, y]) => [int(x), int(y)]) };
  if (route.label) json.label = { dx: int(route.label.dx), dy: int(route.label.dy) };
  return json;
}

const boxJson = (b: Box) => ({ x: int(b.x), y: int(b.y), w: int(b.w), h: int(b.h) });

/** A frame's box with what this level defines of it. */
function frameJson(box: Box, key: string, frames: LevelFrames | undefined): Json {
  const json: { [key: string]: Json } = boxJson(box);
  if (frames?.made.includes(key)) json.made = true;
  const members = frames?.members[key];
  if (members?.length) json.members = [...members].sort();
  return json;
}

/** The file text of a level: its layout and the frame choices defined at it. */
export function serializeLayout(layout: Layout, levelFrames?: LevelFrames): string {
  const frameKeys = new Set(layout.frames ?? []);
  const nodes: { [key: string]: Json } = {};
  const frames: { [key: string]: Json } = {};
  for (const [key, b] of Object.entries(layout.nodes)) {
    if (frameKeys.has(key)) frames[key] = frameJson(b, key, levelFrames);
    else nodes[key] = boxJson(b);
  }
  const edges: { [key: string]: Json } = {};
  for (const [key, route] of Object.entries(layout.edges)) edges[key] = routeJson(route);
  return write({ format: LAYOUT_FORMAT, version: LAYOUT_VERSION, nodes, frames, edges }, "") + "\n";
}

export type ParsedLayout = { ok: true; layout: Layout; frames: LevelFrames } | { ok: false; problem: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function toBox(value: unknown): Box | undefined {
  if (!isObject(value) || ![value.x, value.y, value.w, value.h].every(isInt)) return undefined;
  return { x: int(value.x as number), y: int(value.y as number), w: int(value.w as number), h: int(value.h as number) };
}

interface FrameEntry {
  box: Box;
  made: boolean;
  members: string[];
}

const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((m) => typeof m === "string");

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

function entries<T>(value: unknown, convert: (v: unknown) => T | undefined): Record<string, T> | undefined {
  if (!isObject(value)) return undefined;
  const out: Record<string, T> = {};
  for (const [key, item] of Object.entries(value)) {
    const converted = convert(item);
    if (!converted) return undefined;
    out[key] = converted;
  }
  return out;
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
  const nodes = entries(json.nodes, toBox);
  const edges = entries(json.edges, toRoute);
  const frames = frameEntries(json);
  if (!nodes || !edges || !frames) return { ok: false, problem: "The layout file has invalid node, frame or edge entries." };
  return withFrames(nodes, frames, edges);
}

/** What the frame entries define at their level. */
function levelFrames(frames: Record<string, FrameEntry>, keys: string[]): LevelFrames {
  const members: LevelFrames["members"] = {};
  for (const k of keys) if (frames[k]!.members.length) members[k] = [...frames[k]!.members].sort();
  return { made: keys.filter((k) => frames[k]!.made), members };
}

/** Puts frame boxes into `nodes`, lists their keys in `frames`, and returns the choices beside them. */
function withFrames(nodes: Record<string, Box>, frames: Record<string, FrameEntry>, edges: Record<string, EdgeRoute>): ParsedLayout {
  const keys = Object.keys(frames).sort();
  if (keys.some((k) => k in nodes)) return { ok: false, problem: "The layout file has a key in both nodes and frames." };
  const choices = levelFrames(frames, keys);
  if (!keys.length) return { ok: true, layout: { nodes, edges }, frames: choices };
  const boxes = Object.fromEntries(keys.map((k) => [k, frames[k]!.box]));
  return { ok: true, layout: { nodes: { ...nodes, ...boxes }, edges, frames: keys }, frames: choices };
}
