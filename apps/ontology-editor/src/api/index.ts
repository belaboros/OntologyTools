// Public entry point of api-contract: the HTTP routes and message types shared by the server and
// the browser (plan 0001, "HTTP API"). All paths in requests are relative to the start folder.
import type { DesignGuide } from "../guide/index.ts";

export const API = {
  session: "/api/session",
  list: "/api/list",
  file: "/api/file",
  layout: "/api/layout",
  watch: "/api/watch",
} as const;

/** GET /api/session */
export interface SessionInfo {
  /** Display name of the start folder. */
  root: string;
  /** File given on the command line, relative to the start folder. */
  initialFile?: string;
  /** The design guide the server checked at start-up (spec 0007 FR-1, ADR-1010). */
  guide: DesignGuide;
}

export interface ListEntry {
  name: string;
  kind: "dir" | "ttl";
}

/** GET /api/list?dir=<rel> */
export interface ListResponse {
  dir: string;
  entries: ListEntry[];
}

/** GET /api/file?path=<rel.ttl> */
export interface FileResponse {
  path: string;
  text: string;
  mtimeMs: number;
}

/** A visibility level; each has its own layout file (spec 0002 FR-7, ADR-1004). */
export type LayoutLevel = 1 | 2 | 3 | 4;

/** GET /api/layout?path=<rel.ttl>&level=<1-4> (404 when that level has no layout file) */
export interface LayoutResponse {
  text: string;
}

/** PUT /api/layout?path=<rel.ttl>&level=<1-4> answers this, or an ErrorResponse. */
export interface SaveResponse {
  ok: true;
}

export interface ErrorResponse {
  error: string;
}

/** Server-sent event names of GET /api/watch?path=<rel.ttl>. */
export type WatchEvent = "changed" | "deleted";

/** `x.owl.ttl` + level n -> `x.owl.ttl.L<n>.json` (ADR-1004). The legacy `x.owl.layout.json` has no path. */
export function layoutPathFor(ttlPath: string, level: LayoutLevel): string {
  return `${ttlPath}.L${level}.json`;
}

/** The `level` query value as a level, or undefined unless it is exactly "1" to "4". */
export function parseLayoutLevel(value: string | null): LayoutLevel | undefined {
  return value !== null && /^[1-4]$/.test(value) ? (Number(value) as LayoutLevel) : undefined;
}

/** `x.owl.ttl` -> `x.owl.svg`, the suggested name of an SVG export. */
export function svgNameFor(ttlPath: string): string {
  const name = ttlPath.split("/").pop() ?? "diagram";
  return name.replace(/\.ttl$/i, "") + ".svg";
}
