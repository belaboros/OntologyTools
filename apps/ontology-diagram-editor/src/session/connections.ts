// The connection points of the selected arrow (spec 0023 FR-9): whether the details panel offers to make them
// automatic again, and the command that does it, as one undo step of the level shown.
import type { LoadOptions } from "../codec/index.ts";
import { layoutRules, outlinesOf, resetEnds } from "../layout/index.ts";
import { applyEdit } from "./history.ts";
import { currentLayout, visibleAt, type SessionState } from "./state.ts";

export interface ConnectionPanel {
  /** Key of the selected arrow. */
  key: string;
  /** True if the user placed one of its ends. */
  canReset: boolean;
}

/** Undefined unless an arrow drawn at the level shown is selected. */
export function connectionPanel(state: SessionState): ConnectionPanel | undefined {
  if (state.selection?.kind !== "edge") return undefined;
  const { key } = state.selection;
  const route = currentLayout(state).edges[key];
  return route && { key, canReset: route.placed !== undefined };
}

/** Makes both ends of an arrow automatic and lets the editor choose them; nothing changes without a placed end. */
export function resetConnections(state: SessionState, key: string, { guide }: LoadOptions): SessionState {
  const rules = layoutRules(guide);
  return applyEdit(state, (layout) => resetEnds(layout, key, { rules, outlineOf: outlinesOf(visibleAt(state), rules) }));
}
