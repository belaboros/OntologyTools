// Side pane widths (spec 0002 FR-19 - FR-21): pure rules for dragging a handle, collapsing and
// restoring a pane, keeping the diagram at least DIAGRAM_MIN wide, and remembering the widths in
// browser storage. Storage may be missing or throw (private windows); then the defaults apply.

export type Side = "source" | "details";

export interface PaneWidths {
  source: number;
  details: number;
  /** Widths before the last collapse, restored by the toggles (FR-20). */
  sourceBefore: number;
  detailsBefore: number;
}

export const DIAGRAM_MIN = 240;
export const HANDLE = 6;
export const DEFAULT_DETAILS = 300;
const DEFAULT_SOURCE_SHARE = 0.38;
/** The app's former name, so saved widths stay (root ADR-1028). */
export const STORAGE_KEY = "ontology-diagram-editor.pane-widths";

/** The part of Web Storage this module uses. */
export interface WidthStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const before = (side: Side) => (side === "source" ? "sourceBefore" : "detailsBefore");
const other = (side: Side): Side => (side === "source" ? "details" : "source");
const finite = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0);

export function defaultWidths(total: number): PaneWidths {
  const source = Math.round(total * DEFAULT_SOURCE_SHARE);
  return { source, details: DEFAULT_DETAILS, sourceBefore: source, detailsBefore: DEFAULT_DETAILS };
}

/** The widest a side pane can be with the other pane as it is and the diagram at its minimum. */
const widest = (w: PaneWidths, side: Side, total: number) => Math.max(0, total - w[other(side)] - 2 * HANDLE - DIAGRAM_MIN);

/** Every width a whole number >= 0, and the panes narrow enough to leave the diagram its minimum. */
export function clampWidths(w: PaneWidths, total: number): PaneWidths {
  const out: PaneWidths = {
    source: Math.max(0, finite(w.source)),
    details: Math.max(0, finite(w.details)),
    sourceBefore: Math.max(0, finite(w.sourceBefore)),
    detailsBefore: Math.max(0, finite(w.detailsBefore)),
  };
  out.details = Math.min(out.details, widest(out, "details", total));
  out.source = Math.min(out.source, widest(out, "source", total));
  return out;
}

/** A side pane dragged to `width` (FR-19); a pane dragged to 0 remembers its width before. */
export function resizePane(w: PaneWidths, side: Side, width: number, total: number): PaneWidths {
  const next = Math.min(Math.max(0, Math.round(width)), widest(w, side, total));
  const remembered = next === 0 && w[side] > 0 ? w[side] : w[before(side)];
  return { ...w, [side]: next, [before(side)]: remembered };
}

/** Collapses a pane to 0, or restores it to its width before collapsing (FR-20). */
export function togglePane(w: PaneWidths, side: Side, total: number): PaneWidths {
  if (w[side] > 0) return { ...w, [side]: 0, [before(side)]: w[side] };
  const restored = w[before(side)] > 0 ? w[before(side)] : defaultWidths(total)[side];
  return resizePane(w, side, restored, total);
}

function parse(text: string | null): PaneWidths | undefined {
  if (!text) return undefined;
  try {
    const v = JSON.parse(text) as Record<string, unknown>;
    const keys = ["source", "details", "sourceBefore", "detailsBefore"] as const;
    if (typeof v !== "object" || v === null || Array.isArray(v) || !keys.every((k) => typeof v[k] === "number")) return undefined;
    return { source: v.source as number, details: v.details as number, sourceBefore: v.sourceBefore as number, detailsBefore: v.detailsBefore as number };
  } catch {
    return undefined;
  }
}

/** The remembered widths (FR-21), or the defaults when there are none or storage fails. */
/** The remembered widths as stored (not clamped to the window), or the defaults. */
export function readWidths(storage: WidthStorage | undefined, total: number): PaneWidths {
  let stored: PaneWidths | undefined;
  try {
    stored = parse(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    stored = undefined;
  }
  return stored ?? defaultWidths(total);
}

/** The remembered widths, clamped to a window of width `total`. */
export function loadWidths(storage: WidthStorage | undefined, total: number): PaneWidths {
  return clampWidths(readWidths(storage, total), total);
}

export function saveWidths(storage: WidthStorage | undefined, w: PaneWidths): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ source: w.source, details: w.details, sourceBefore: w.sourceBefore, detailsBefore: w.detailsBefore }));
  } catch {
    // Storage blocked or full: the widths are simply not remembered.
  }
}

/** The browser's localStorage, or undefined where even touching it throws. */
export function browserStorage(): WidthStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
