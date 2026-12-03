// Side panel rules (spec 0009, FR-12; sizes from plan 0009): resize within min/max, fold to a strip,
// auto-fold below AUTO_FOLD, and keep the chat at least CHAT_MIN wide while auto-layout opens a panel.
// Adapted from the diagram editor's pane-widths.ts (spec 0002); copied, not shared (plan 0009).
// What the user chooses (width, folded) is what gets saved; auto-fold and squeezing apply only to what
// is shown.
import type { PanelSetting } from "./settings.ts";

export type Side = "options" | "element";

export const SIZES = {
  options: { width: 280, min: 200, max: 480 },
  element: { width: 420, min: 280, max: 720 },
  strip: 28,
  handle: 6,
  chatMin: 480,
  autoFold: 1000,
} as const;

export interface Panes {
  options: PanelSetting;
  element: PanelSetting;
  /** The window was below the auto-fold width when last measured. */
  narrow: boolean;
  /** Panels the user unfolded while the window was narrow; cleared when the window crosses the threshold. */
  openedWhileNarrow: Record<Side, boolean>;
}

export interface ShownPanel {
  width: number;
  folded: boolean;
}

export interface Layout {
  options: ShownPanel;
  element: ShownPanel & { hidden: boolean };
  chat: number;
}

const isNarrow = (windowWidth: number) => windowWidth < SIZES.autoFold;
const clampWidth = (side: Side, width: number) => Math.min(SIZES[side].max, Math.max(SIZES[side].min, Math.round(width)));

export function initialPanes(options: PanelSetting, element: PanelSetting, windowWidth: number): Panes {
  return { options, element, narrow: isNarrow(windowWidth), openedWhileNarrow: { options: false, element: false } };
}

/** Folded as shown: by the user, or by auto-fold unless the user opened it while narrow. */
export function isFolded(p: Panes, side: Side): boolean {
  return p[side].folded || (p.narrow && !p.openedWhileNarrow[side]);
}

export function onWindowWidth(p: Panes, windowWidth: number): Panes {
  const narrow = isNarrow(windowWidth);
  return narrow === p.narrow ? p : { ...p, narrow, openedWhileNarrow: { options: false, element: false } };
}

export function toggleFold(p: Panes, side: Side, windowWidth: number): Panes {
  const at = onWindowWidth(p, windowWidth);
  const unfold = isFolded(at, side);
  return { ...at, [side]: { ...at[side], folded: !unfold }, openedWhileNarrow: { ...at.openedWhileNarrow, [side]: unfold && at.narrow } };
}

/** A drag (or arrow key) of `delta` px on a panel's inner edge, from `startWidth`. */
export function resizeBy(p: Panes, side: Side, startWidth: number, delta: number): Panes {
  const grow = side === "options" ? delta : -delta;
  return { ...p, [side]: { ...p[side], width: clampWidth(side, startWidth + grow) } };
}

function shown(p: Panes, side: Side): ShownPanel {
  return isFolded(p, side) ? { width: SIZES.strip, folded: true } : { width: clampWidth(side, p[side].width), folded: false };
}

/** Narrows an unfolded panel down to its minimum by up to `excess` px; returns what is left of it. */
function squeeze(panel: ShownPanel, side: Side, excess: number): number {
  if (panel.folded || panel.width === 0 || excess <= 0) return excess;
  const cut = Math.min(excess, panel.width - SIZES[side].min);
  panel.width -= cut;
  return excess - cut;
}

/** The widths shown in a window of `windowWidth` px; the element panel is narrowed first. */
export function layout(p: Panes, windowWidth: number, elementVisible: boolean): Layout {
  const at = onWindowWidth(p, windowWidth);
  const options = shown(at, "options");
  const element = elementVisible ? { ...shown(at, "element"), hidden: false } : { width: 0, folded: false, hidden: true };
  const excess = options.width + element.width + SIZES.chatMin - windowWidth;
  squeeze(options, "options", squeeze(element, "element", excess));
  return { options, element, chat: windowWidth - options.width - element.width };
}
