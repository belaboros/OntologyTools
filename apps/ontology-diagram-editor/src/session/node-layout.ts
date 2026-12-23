// Applies the result of Layout Nodes (spec 0030), which arrives later, as one undo step of the level shown.
import { frameOf, mergedOrder, withAxisOrder, type GridChoice, type GridDirection, type GridOrder, type Layout, type LevelFrames } from "../model/index.ts";
import type { LoadOptions } from "../codec/index.ts";
import { frameContext, growFrames, layoutRules } from "../layout/index.ts";
import { choose, ownFrames } from "./choose.ts";
import { applyEdit, withLevel } from "./history.ts";
import { currentLayout, visibleAt, type SessionState } from "./state.ts";

export interface NodeLayoutChange {
  layout: Layout;
  /** Grids whose columns and rows got a new order. */
  orders: readonly GridOrder[];
}

function withOrder(choice: GridChoice, axis: GridDirection, shown: readonly string[], next: readonly string[]): GridChoice {
  const isSame = next.every((key, i) => key === shown[i]);
  return isSame ? choice : withAxisOrder(choice, axis, mergedOrder(choice[axis].order, shown, next));
}

/** What the level defines with the new orders of its own grids; undefined if none of these changes. */
function withOrders(state: SessionState, orders: readonly GridOrder[]): LevelFrames | undefined {
  const tree = visibleAt(state).frames;
  const own = ownFrames(state);
  const changed = orders.flatMap(({ owner, columns, rows }) => {
    const [choice, grid] = [own.grids?.[owner], frameOf(tree, owner)?.grid];
    return choice && grid ? [[owner, withOrder(withOrder(choice, "columns", grid.columns, columns), "rows", grid.rows, rows)] as const] : [];
  });
  return changed.length ? { ...own, grids: { ...own.grids, ...Object.fromEntries(changed) } } : undefined;
}

/** The layout with every frame around its members, which rounding may have moved, and every bar in the order that the app shows. */
function inFrames(state: SessionState, layout: Layout, { guide, measure }: LoadOptions): Layout {
  const graph = visibleAt(state);
  return graph.frames.frames.length ? growFrames(layout, frameContext(graph, measure, layoutRules(guide))) : layout;
}

const isAsBefore = (latest: SessionState, before: SessionState) =>
  latest.path === before.path && latest.graph === before.graph && latest.level === before.level && latest.frames === before.frames && currentLayout(latest) === currentLayout(before);

/**
 * Applies a layout made from `before` to the latest state, or returns undefined if the diagram changed meanwhile.
 * A grid that another level defines keeps its order.
 */
export function applyNodeLayout(latest: SessionState, before: SessionState, { layout, orders }: NodeLayoutChange, options: LoadOptions): SessionState | undefined {
  if (!latest.graph || !isAsBefore(latest, before)) return undefined;
  const own = withOrders(latest, orders);
  if (!own) return applyEdit(latest, () => inFrames(latest, layout, options));
  const chosen = choose(latest, own, options);
  return withLevel(chosen, (ls) => ({ ...ls, layout: inFrames(chosen, layout, options) }));
}
