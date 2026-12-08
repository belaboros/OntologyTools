// The JSON of a layout file (ADR-1003): written with sorted keys and points inline, and the checks and
// conversions that every section shares.
import type { Box } from "../model/index.ts";

export type Json = number | string | boolean | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

const isNumberList = (value: Json[]) => value.every((v) => typeof v === "number");
const isInline = (value: Json[]) => isNumberList(value) || value.every((v) => Array.isArray(v) && isNumberList(v));

export function write(value: Json, indent = ""): string {
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (isInline(value)) return `[${value.map((v) => write(v)).join(", ")}]`;
    const inner = indent + "  ";
    return `[\n${value.map((v) => inner + write(v, inner)).join(",\n")}\n${indent}]`;
  }
  const keys = Object.keys(value).sort();
  if (!keys.length) return "{}";
  const inner = indent + "  ";
  return `{\n${keys.map((k) => `${inner}${JSON.stringify(k)}: ${write(value[k]!, inner)}`).join(",\n")}\n${indent}}`;
}

export const int = Math.round;

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const isInt = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((m) => typeof m === "string");

export const boxJson = (b: Box) => ({ x: int(b.x), y: int(b.y), w: int(b.w), h: int(b.h) });

export function toBox(value: unknown): Box | undefined {
  if (!isObject(value) || ![value.x, value.y, value.w, value.h].every(isInt)) return undefined;
  return { x: int(value.x as number), y: int(value.y as number), w: int(value.w as number), h: int(value.h as number) };
}

/** An object's entries converted one by one; undefined if it is no object or one can't be converted. */
export function entries<T>(value: unknown, convert: (v: unknown) => T | undefined): Record<string, T> | undefined {
  if (!isObject(value)) return undefined;
  const out: Record<string, T> = {};
  for (const [key, item] of Object.entries(value)) {
    const converted = convert(item);
    if (!converted) return undefined;
    out[key] = converted;
  }
  return out;
}
