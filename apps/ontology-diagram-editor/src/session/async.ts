// Commands that finish later: auto-layout, and applying a result to the state at the time it arrives.
import { autoLayout } from "../autolayout/index.ts";
import type { LoadOptions } from "../codec/index.ts";
import { inLine } from "./apply-frames.ts";
import { BUILD_BANNERS, withoutBanners } from "./banners.ts";
import { applyEdit } from "./history.ts";
import { currentLayout, levelState, visibleAt, withPrunedSelection, type LevelState, type SessionState } from "./state.ts";

/** Auto-layout of the elements visible at the level shown (FR-12): one undo step of that level. Grids keep their size (spec 0021 FR-10). */
export async function autoLayoutSession(state: SessionState, options: LoadOptions): Promise<SessionState> {
  if (!state.graph || !levelState(state)) return state;
  const next = await autoLayout(visibleAt(state), { ...options, current: currentLayout(state) });
  return applyEdit(state, () => next);
}

const sameDocument = (a: SessionState, b: SessionState) => a.path === b.path && a.graph === b.graph;

/** The level that `shown` built, with the frames of the latest state. */
function builtInLine(latest: SessionState, shown: SessionState, options: LoadOptions): LevelState | undefined {
  const built = shown.levels[shown.level];
  if (!built || !latest.graph) return built;
  const layout = inLine(latest.graph, shown.level, { layout: built.layout, frames: shown.frames }, latest.frames, options);
  return layout === built.layout ? built : { ...built, layout };
}

/**
 * Applies the result of an async showLevel, computed from an older state, to the latest state, so
 * edits made while it ran are kept (review T25). A result for another file or text is dropped; a
 * level built meanwhile is kept as it is. If the frames changed meanwhile, the new level is brought in
 * line with them (spec 0019).
 */
export function rebaseShowLevel(latest: SessionState, shown: SessionState, options: LoadOptions): SessionState {
  if (!sameDocument(latest, shown)) return latest;
  const level = shown.level;
  const built = builtInLine(latest, shown, options);
  const existing = latest.levels[level];
  const fresh = existing === undefined && built !== undefined;
  const banners = fresh
    ? [...withoutBanners(latest.banners, ["hidden", ...BUILD_BANNERS], level), ...shown.banners.filter((b) => b.level === level && BUILD_BANNERS.includes(b.kind))]
    : withoutBanners(latest.banners, ["hidden"]);
  const next: SessionState = { ...latest, level, levels: { ...latest.levels, [level]: existing ?? built }, banners };
  return withPrunedSelection(next);
}

/**
 * Applies an async auto-layout of `before` to the latest state as one more undo step (review T25). It is
 * dropped if the frames changed meanwhile: it was made for other frames (spec 0019).
 */
export function rebaseAutoLayout(latest: SessionState, before: SessionState, result: SessionState): SessionState {
  if (latest === before) return result;
  if (!sameDocument(latest, before) || latest.level !== before.level || latest.frames !== before.frames) return latest;
  const layout = currentLayout(result);
  return applyEdit(latest, () => layout);
}
