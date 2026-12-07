// Wheel and pinch (spec 0002 FR-18, Q31; drawio-reference S38 - S43). Pure dispatch in the manner
// of draw.io v32.7.7:
//   - Where draw.io detects the device (Chrome or Firefox on macOS or Windows, `Graph.zoomWheel =
//     Graph.trackpadDetection`), a trackpad scroll pans and a plain mouse wheel zooms one step.
//     Elsewhere (Safari, Linux) a plain wheel scrolls.
//   - Ctrl+wheel (also what a Chromium pinch sends) and Cmd+wheel zoom at the cursor; a pinch zooms
//     in proportion to its delta. Space+wheel zooms. Alt+wheel scrolls vertically, Alt+Shift+wheel
//     horizontally.
//   - Safari sends `gesture*` events for a pinch: one zoom step each time the gesture's scale moves
//     more than 0.2 from the last step (copied from mxEvent.addMouseWheelListener).
// The trackpad classifier follows draw.io's rule (Graph.prototype.isTrackpadWheelEvent): Chromium's
// legacy wheelDelta is 120 per mouse notch, while a trackpad's is 3× its pixel delta on macOS and 1×
// on Windows, give or take 1 because wheelDelta is an integer and the pixel delta is not; Firefox
// reports line deltas for a mouse and pixel deltas for a trackpad. The first event of a gesture
// decides for all of it.

export const ZOOM_FACTOR = 1.2;
const PINCH_SPEED = 0.01;
/** A Ctrl wheel with a smaller delta is a trackpad pinch and zooms in proportion (mxEvent: "small deltas of pinch gestures"). */
const PINCH_MAX_DELTA = 50;
const LINE_HEIGHT = 16;
const SAFARI_PINCH_THRESHOLD = 0.2;
/** A longer pause (ms) between wheel events starts a new gesture (draw.io: wheelGestureDelay). */
const WHEEL_GESTURE_DELAY = 250;
const WHEEL_DELTA_TOLERANCE = 1;

export interface WheelLike {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  /** Chromium's legacy wheel deltas, when the browser sends them. */
  wheelDeltaX?: number | undefined;
  wheelDeltaY?: number | undefined;
  /** When the event happened, in ms. */
  timeStamp: number;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

export interface WheelEnv {
  /** draw.io's trackpadDetection: Chrome or Firefox on macOS or Windows. */
  zoomWheel: boolean;
  mac: boolean;
  firefox: boolean;
  /** The space bar is held. */
  space: boolean;
}

/** The device found for the current run of wheel events; `wheelCommand` updates it. */
export interface WheelGesture {
  last?: { time: number; trackpad: boolean };
}

export type WheelCommand = { type: "pan"; dx: number; dy: number } | { type: "zoom"; factor: number };

export function wheelEnv(space: boolean): WheelEnv {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const mac = /Mac OS X|Macintosh/.test(ua);
  const firefox = /Firefox\//.test(ua);
  const chrome = /Chrome\//.test(ua);
  return { zoomWheel: (mac || /Windows/.test(ua)) && (chrome || firefox), mac, firefox, space };
}

export function isTrackpad(e: WheelLike, env: WheelEnv): boolean {
  if (e.deltaMode !== 0) return false;
  if (env.firefox) return true;
  const ratio = env.mac ? 3 : 1;
  const matches = (legacy: number | undefined, delta: number) => Math.abs((legacy ?? 0) + ratio * delta) <= WHEEL_DELTA_TOLERANCE;
  return matches(e.wheelDeltaX, e.deltaX) && matches(e.wheelDeltaY, e.deltaY);
}

function isTrackpadGesture(e: WheelLike, env: WheelEnv, gesture: WheelGesture): boolean {
  const { last } = gesture;
  const trackpad = last && e.timeStamp - last.time <= WHEEL_GESTURE_DELAY ? last.trackpad : isTrackpad(e, env);
  gesture.last = { time: e.timeStamp, trackpad };
  return trackpad;
}

const step = (e: WheelLike): WheelCommand => ({ type: "zoom", factor: (e.deltaY || e.deltaX) < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR });
const neg = (v: number) => (v === 0 ? 0 : -v);
const scale = (e: WheelLike) => (e.deltaMode === 1 ? LINE_HEIGHT : 1);

function scroll(e: WheelLike, horizontal: boolean): WheelCommand {
  const amount = neg((e.deltaY || e.deltaX) * scale(e));
  return horizontal ? { type: "pan", dx: amount, dy: 0 } : { type: "pan", dx: 0, dy: amount };
}

export function wheelCommand(e: WheelLike, env: WheelEnv, gesture: WheelGesture = {}): WheelCommand {
  if (e.ctrlKey) return Math.abs(e.deltaY) < PINCH_MAX_DELTA ? { type: "zoom", factor: Math.exp(-e.deltaY * PINCH_SPEED) } : step(e);
  if (e.metaKey || env.space) return step(e);
  if (e.altKey) return scroll(e, e.shiftKey);
  if (!env.zoomWheel || isTrackpadGesture(e, env, gesture)) return { type: "pan", dx: neg(e.deltaX * scale(e)), dy: neg(e.deltaY * scale(e)) };
  if (e.shiftKey) return scroll(e, true);
  return step(e);
}

/** Safari pinch: the zoom factor of one step once the gesture's scale moved far enough from `last`. */
export function pinchStep(last: number, current: number): number | undefined {
  const diff = last - current;
  if (Math.abs(diff) <= SAFARI_PINCH_THRESHOLD) return undefined;
  return diff < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR;
}
