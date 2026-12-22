// The keys of the diagram that DiagramEditor doesn't handle (spec 0002 FR-15, X-3, X-6; drawio-reference S27 -
// S31, E3, E6). The editor itself nudges with the arrow keys and clears with Escape. Keys the app handles
// elsewhere (Cmd/Ctrl+S, Z) are left alone; Cmd/Ctrl+C is Copy for draw.io (spec 0003 FR-7).
import type { Direction } from "./selection.ts";

export type KeyCommand =
  | { type: "nearest"; direction: Direction }
  | { type: "selectAll" }
  | { type: "clear" }
  /** Copy for draw.io (spec 0003 FR-7); the view hands it to its onCopy prop. */
  | { type: "copy" }
  /** The key is consumed and does nothing (draw.io features the app does not have, X-3, X-6). */
  | { type: "swallow" };

type KeyLike = Pick<KeyboardEvent, "key" | "shiftKey" | "altKey" | "metaKey" | "ctrlKey">;

const ARROWS: ReadonlyMap<string, Direction> = new Map([
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
]);

const SWALLOWED = new Set(["Delete", "Backspace"]);
const SWALLOWED_WITH_TOGGLE = new Set(["v", "x", "d"]);

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

function arrow({ key, altKey, shiftKey }: KeyLike, toggle: boolean): KeyCommand | undefined {
  const direction = ARROWS.get(key);
  if (!direction || !(toggle || altKey)) return undefined;
  return toggle || shiftKey ? { type: "swallow" } : { type: "nearest", direction };
}

function withToggle(e: KeyLike): KeyCommand | undefined {
  const key = e.key.toLowerCase();
  if (key === "a") return e.shiftKey ? { type: "clear" } : { type: "selectAll" };
  if (key === "c") return { type: "copy" };
  return SWALLOWED_WITH_TOGGLE.has(key) ? { type: "swallow" } : undefined;
}

/** The command of a key press; undefined for a key of the editor or the app. */
export function keyCommand(e: KeyLike, mac: boolean): KeyCommand | undefined {
  const toggle = mac ? e.metaKey : e.ctrlKey;
  if (SWALLOWED.has(e.key)) return { type: "swallow" };
  return (toggle ? withToggle(e) : undefined) ?? arrow(e, toggle);
}
