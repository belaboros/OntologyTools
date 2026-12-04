// Layout file format v2 (ADR-1003, ADR-1007): sorted keys at every level, integer coordinates,
// 2-space indent, points written inline, trailing newline, so an unchanged layout gives identical
// bytes. `nodes` holds plain shapes and `frames` frame boxes (spec 0006); in memory both are in
// `Layout.nodes` and `Layout.frames` lists the frame keys. Version 1 files (no frames) still read.
import type { Box, EdgeRoute, Layout, Point } from "../model/index.ts";

export const LAYOUT_FORMAT = "ontology-diagram-editor/layout";
export const LAYOUT_VERSION = 2;
/** Versions parseLayout reads: v1 is read as v2 without frames (ADR-1007). */
const READABLE_VERSIONS: readonly unknown[] = [1, 2];

type Json = number | string | Json[] | { [key: string]: Json };

const isNumberList = (value: Json[]) => value.every((v) => typeof v === "number");
const isInline = (value: Json[]) => isNumberList(value) || value.every((v) => Array.isArray(v) && isNumberList(v));

function write(value: Json, indent: string): string {
  if (typeof value === "number" || typeof value === "string") return JSON.stringify(value);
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

export function serializeLayout(layout: Layout): string {
  const frameKeys = new Set(layout.frames ?? []);
  const nodes: { [key: string]: Json } = {};
  const frames: { [key: string]: Json } = {};
  for (const [key, b] of Object.entries(layout.nodes)) {
    (frameKeys.has(key) ? frames : nodes)[key] = { x: int(b.x), y: int(b.y), w: int(b.w), h: int(b.h) };
  }
  const edges: { [key: string]: Json } = {};
  for (const [key, route] of Object.entries(layout.edges)) edges[key] = routeJson(route);
  return write({ format: LAYOUT_FORMAT, version: LAYOUT_VERSION, nodes, frames, edges }, "") + "\n";
}

export type ParsedLayout = { ok: true; layout: Layout } | { ok: false; problem: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function toBox(value: unknown): Box | undefined {
  if (!isObject(value) || ![value.x, value.y, value.w, value.h].every(isInt)) return undefined;
  return { x: int(value.x as number), y: int(value.y as number), w: int(value.w as number), h: int(value.h as number) };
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
  const frames = json.version === 1 ? {} : entries(json.frames, toBox);
  if (!nodes || !edges || !frames) return { ok: false, problem: "The layout file has invalid node, frame or edge entries." };
  return withFrames(nodes, frames, edges);
}

/** Puts frame boxes into `nodes` and lists their keys in `frames` (ADR-1007). */
function withFrames(nodes: Record<string, Box>, frames: Record<string, Box>, edges: Record<string, EdgeRoute>): ParsedLayout {
  const frameKeys = Object.keys(frames).sort();
  if (frameKeys.some((k) => k in nodes)) return { ok: false, problem: "The layout file has a key in both nodes and frames." };
  if (!frameKeys.length) return { ok: true, layout: { nodes, edges } };
  return { ok: true, layout: { nodes: { ...nodes, ...frames }, edges, frames: frameKeys } };
}
