// The pointer state machine of the diagram view (spec 0001 FR-11 – FR-13; spec 0002 FR-13, FR-16,
// FR-18, FR-22). startGesture decides what a press starts; this hook carries it out: a drag previews
// the edited layout locally and commits exactly one edit on release (one undo step per gesture), a
// rubberband selects on release, a press that moves no more than the drag tolerance is a click,
// Escape cancels, and dragging shapes near the pane's edge auto-scrolls.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Box, Layout, PlacedEnd, Point } from "../../model/index.ts";
import { endsOf, moveEnd, moveLabel, moveNodes, moveSegment, resizeFrame, withDescendants, type FrameContext, type RouteRules } from "../../layout/index.ts";
import { draggedEnd } from "./end-drag.ts";
import { autoScrollStep, DRAG_TOLERANCE, startGesture, type Gesture, type PaneRect, type PressTarget } from "./gesture-start.ts";
import { caught, normRect, shapesAt, worldRect } from "./hit.ts";
import { nextSelection, nodeKeys, NO_MODS, type Mods, type SelectionAction } from "./selection.ts";
import { snapMove, type Guide } from "./snap.ts";
import type { DiagramSelection } from "./types.ts";
import { pan, toWorld, type Viewport } from "./viewport.ts";

export type { PressTarget };

const AUTO_SCROLL_MS = 30;

export interface GestureOptions {
  layout: Layout;
  viewport: Viewport;
  selection: DiagramSelection;
  /** Keys of the drawn shapes in drawing order (the last one is on top). */
  drawOrder: readonly string[];
  mac: boolean;
  /** Frames of the shown graph (spec 0006): moves take members along and grow enclosing frames. */
  frames: FrameContext;
  /** The guide's line shape and router values (spec 0007, ADR-1011). */
  rules: RouteRules;
  /** The guide's grid step for snapping (spec 0007 FR-7). */
  grid: number;
  onEdit: (edit: (layout: Layout) => Layout) => void;
  onSelect: (selection: DiagramSelection) => void;
  onViewport?: ((viewport: Viewport) => void) | undefined;
}

interface Active {
  gesture: Gesture;
  mods: Mods;
  start: Point;
  last: Point;
  origin: PaneRect;
  startVp: Viewport;
  /** The viewport now (auto-scroll changes it during the drag). */
  vp: Viewport;
  moved: boolean;
  /** The last place of a dragged end where the arrow had a length (spec 0023). */
  placed?: PlacedEnd | undefined;
  timer?: ReturnType<typeof setInterval> | undefined;
}

interface Feedback {
  preview?: Layout | undefined;
  rubberband?: Box | undefined;
  guides?: Guide[] | undefined;
}

export const modsOf = (e: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; altKey: boolean }, mac: boolean): Mods => ({
  shift: e.shiftKey,
  toggle: mac ? e.metaKey : e.ctrlKey,
  alt: e.altKey,
});

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

const local = (a: Active, [x, y]: Point): Point => [x - a.origin.left, y - a.origin.top];

/** The pointer's movement since the press in world units, including auto-scroll. */
function worldDelta(a: Active): Point {
  const [x0, y0] = toWorld(a.startVp, local(a, a.start));
  const [x1, y1] = toWorld(a.vp, local(a, a.last));
  return [x1 - x0, y1 - y0];
}

function drawnBoxes(layout: Layout, keys: readonly string[]): Record<string, Box> {
  const boxes: Record<string, Box> = {};
  for (const k of keys) if (layout.nodes[k]) boxes[k] = layout.nodes[k];
  return boxes;
}

/** The edit of an end drag: to where the pointer is, or to the last place that worked; undefined if there was none. */
function endEdit(a: Active, g: Extract<Gesture, { kind: "end" }>, o: GestureOptions, live: Mods): ((l: Layout) => Layout) | undefined {
  const shape = endsOf(g.key)?.[g.end];
  const box = shape && o.layout.nodes[shape];
  if (!box) return undefined;
  const to = draggedEnd({ pointer: toWorld(a.vp, local(a, a.last)), box, outline: o.frames.outlineOf(shape), scale: a.vp.scale, alt: live.alt });
  if (moveEnd(o.layout, g.key, g.end, to, o.frames) !== o.layout) a.placed = to;
  const { placed } = a;
  return placed && ((l) => moveEnd(l, g.key, g.end, placed, o.frames));
}

/** The edit of a segment, label or resize drag (no snapping, no guides), or undefined for others. */
function handleEdit(g: Gesture, o: GestureOptions, dx: number, dy: number): ((l: Layout) => Layout) | undefined {
  if (g.kind === "segment") return (l) => moveSegment(l, g.key, g.index, Math.round(g.horizontal ? dy : dx), o.frames);
  if (g.kind === "label") return (l) => moveLabel(l, g.key, Math.round(dx), Math.round(dy));
  // Resizing does not snap to the grid (plan 0006).
  if (g.kind === "resize") return (l) => resizeFrame(l, o.frames, { key: g.key, handle: g.handle, dx: Math.round(dx), dy: Math.round(dy) });
  return undefined;
}

/** The layout edit and guides of the current drag, or undefined for gestures that do not edit. */
function dragEdit(a: Active, o: GestureOptions, live: Mods): { edit: (l: Layout) => Layout; guides?: Guide[] } | undefined {
  const [dx, dy] = worldDelta(a);
  const g = a.gesture;
  const edit = g.kind === "end" ? endEdit(a, g, o, live) : handleEdit(g, o, dx, dy);
  if (edit) return { edit };
  if (g.kind !== "move") return undefined;
  const boxes = drawnBoxes(o.layout, o.drawOrder);
  // A moved frame's members move with it, so they are not snapping targets (spec 0006 FR-9).
  const moving = withDescendants(o.frames, g.keys);
  const snapped = snapMove({ boxes, moving, dx, dy, mods: live, scale: a.vp.scale, grid: o.grid });
  return { edit: (l) => moveNodes(l, g.keys, snapped.dx, snapped.dy, { frames: o.frames }), guides: snapped.guides };
}

function rubberbandRect(a: Active): Box {
  return normRect(local(a, a.start), local(a, a.last));
}

/** The selection a press that did not move stands for, or undefined to keep it. */
function clickResult(a: Active, o: GestureOptions): DiagramSelection | undefined {
  const g = a.gesture;
  const click = g.kind === "pan" || g.kind === "none" ? undefined : g.click;
  if (!click) return undefined;
  if (click !== "behind") return nextSelection(o.selection, click);
  const under = shapesAt(drawnBoxes(o.layout, o.drawOrder), o.drawOrder, toWorld(a.vp, local(a, a.start)));
  const pick = under[1] ?? under[0];
  return pick ? nextSelection(o.selection, { type: "clickShape", key: pick, mods: NO_MODS }) : nextSelection(o.selection, { type: "clickEmpty", mods: NO_MODS });
}

/** Applies a finished gesture: a click selects, a drag edits or selects with its rubberband. */
function finish(a: Active, o: GestureOptions, live: Mods): void {
  const g = a.gesture;
  // A click-only gesture (Cmd+press on a shape, a press on an edge) stays a click even if the pointer moved (E6, X-2).
  if (!a.moved || g.kind === "click") {
    const result = clickResult(a, o);
    if (g.kind !== "pan" && g.kind !== "none" && g.click) o.onSelect(result);
    return;
  }
  if (g.kind === "rubberband") {
    const rect = worldRect(a.vp, rubberbandRect(a));
    const action: SelectionAction = { type: "rubberband", keys: caught(drawnBoxes(o.layout, o.drawOrder), rect, g.rule), mods: a.mods };
    o.onSelect(nextSelection(o.selection, action));
    return;
  }
  const drag = dragEdit(a, o, live);
  if (drag) o.onEdit(drag.edit);
}

export function useGestures(options: GestureOptions) {
  const [feedback, setFeedback] = useState<Feedback>({});
  const active = useRef<Active | undefined>(undefined);
  const space = useRef(false);
  const latest = useRef(options);
  latest.current = options;

  const show = (a: Active, live: Mods) => {
    const g = a.gesture;
    if (g.kind === "pan") latest.current.onViewport?.(pan(a.startVp, a.last[0] - a.start[0], a.last[1] - a.start[1]));
    else if (g.kind === "rubberband") setFeedback({ rubberband: rubberbandRect(a) });
    else {
      const drag = dragEdit(a, latest.current, live);
      if (drag) setFeedback({ preview: drag.edit(latest.current.layout), guides: drag.guides });
    }
  };

  const stop = () => {
    const a = active.current;
    if (a?.timer) clearInterval(a.timer);
    active.current = undefined;
    setFeedback({});
  };

  const autoScroll = (a: Active, live: Mods) => {
    const [sx, sy] = a.gesture.kind === "move" ? autoScrollStep(a.origin, a.last) : [0, 0];
    if (sx === 0 && sy === 0) {
      if (a.timer) clearInterval(a.timer);
      a.timer = undefined;
    } else if (!a.timer) {
      a.timer = setInterval(() => {
        const [tx, ty] = autoScrollStep(a.origin, a.last);
        a.vp = pan(a.vp, tx, ty);
        latest.current.onViewport?.(a.vp);
        show(a, live);
      }, AUTO_SCROLL_MS);
    }
  };

  useWindowListeners({
    pointermove: (event: PointerEvent) => {
      const a = active.current;
      if (!a) return;
      a.last = [event.clientX, event.clientY];
      if (!a.moved && !beyondTolerance(a)) return;
      a.moved = true;
      const live = modsOf(event, latest.current.mac);
      show(a, live);
      autoScroll(a, live);
    },
    pointerup: (event: PointerEvent) => {
      const a = active.current;
      if (!a) return;
      a.last = [event.clientX, event.clientY];
      stop();
      finish(a, latest.current, modsOf(event, latest.current.mac));
    },
    key: (event: KeyboardEvent) => {
      if (event.key === " " && !isTextInput(event.target)) space.current = event.type === "keydown";
      if (event.type === "keydown" && event.key === "Escape" && active.current) {
        event.stopPropagation();
        event.preventDefault();
        stop();
      }
    },
    blur: () => (space.current = false),
  });

  const start = (target: PressTarget, event: PointerEvent) => {
    const o = latest.current;
    const mods = modsOf(event, o.mac);
    const straight = o.rules.lineShape === "straight";
    const gesture = startGesture({ target, button: event.button, mods, ctrl: event.ctrlKey, space: space.current, mac: o.mac, selected: nodeKeys(o.selection), straight });
    if (gesture.kind === "none") return;
    event.stopPropagation();
    event.preventDefault();
    const at: Point = [event.clientX, event.clientY];
    active.current = { gesture, mods, start: at, last: at, origin: focusPane(event), startVp: o.viewport, vp: o.viewport, moved: false };
    if (gesture.kind === "move" && gesture.onPress) o.onSelect(nextSelection(o.selection, gesture.onPress));
  };

  return { ...feedback, start, space, dragging: () => active.current !== undefined };
}

const beyondTolerance = (a: Active) => Math.max(Math.abs(a.last[0] - a.start[0]), Math.abs(a.last[1] - a.start[1])) > DRAG_TOLERANCE;

/** Focuses the diagram's <svg> (for its keyboard shortcuts) and returns its rectangle on screen. */
function focusPane(event: PointerEvent): PaneRect {
  const svg = (event.target as Element | null)?.closest?.("svg");
  svg?.focus?.({ preventScroll: true });
  const r = svg?.getBoundingClientRect?.();
  return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 };
}

interface WindowHandlers {
  pointermove: (event: PointerEvent) => void;
  pointerup: (event: PointerEvent) => void;
  /** keydown and keyup, in the capture phase, so Escape during a drag never reaches the diagram's own keys. */
  key: (event: KeyboardEvent) => void;
  blur: () => void;
}

/** Window listeners for the lifetime of the view; a layout effect, so they exist before the first pointer event. */
function useWindowListeners(handlers: WindowHandlers): void {
  const latest = useRef(handlers);
  latest.current = handlers;
  useLayoutEffect(() => {
    const list: [string, (e: never) => void, boolean][] = [
      ["pointermove", (e: PointerEvent) => latest.current.pointermove(e), false],
      ["pointerup", (e: PointerEvent) => latest.current.pointerup(e), false],
      ["pointercancel", (e: PointerEvent) => latest.current.pointerup(e), false],
      ["keydown", (e: KeyboardEvent) => latest.current.key(e), true],
      ["keyup", (e: KeyboardEvent) => latest.current.key(e), true],
      ["blur", () => latest.current.blur(), false],
    ];
    for (const [type, fn, capture] of list) window.addEventListener(type, fn as EventListener, capture);
    return () => {
      for (const [type, fn, capture] of list) window.removeEventListener(type, fn as EventListener, capture);
    };
  }, []);
}

function isTextInput(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return Boolean(el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? "")));
}
