// Applies wheel commands and Safari pinch gestures to the viewport (spec 0002 FR-18; drawio-reference
// S38 - S43). Zoom is always anchored at the cursor (X-10). Panning and zooming never edit the layout.
import { useEffect, useRef } from "preact/hooks";
import type { Point } from "../../model/index.ts";
import { pan, zoomAt, type Viewport } from "./viewport.ts";
import { pinchStep, wheelCommand, wheelEnv, type WheelGesture, type WheelLike } from "./wheel.ts";

export interface WheelOptions {
  viewport: Viewport;
  onViewport?: ((viewport: Viewport) => void) | undefined;
  /** Whether the space bar is held. */
  space: { current: boolean };
}

const cursorIn = (el: Element | null, e: { clientX: number; clientY: number }): Point => {
  const r = el?.getBoundingClientRect?.() ?? { left: 0, top: 0 };
  return [e.clientX - r.left, e.clientY - r.top];
};

interface SafariGesture extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/** Returns the wheel handler and a ref callback for the <svg> (Safari's gesture events need a real listener). */
export function useWheel(options: WheelOptions) {
  const latest = useRef(options);
  latest.current = options;
  const svg = useRef<SVGSVGElement | null>(null);
  const gesture = useRef<WheelGesture>({});

  const zoom = (factor: number, at: Point) => latest.current.onViewport?.(zoomAt(latest.current.viewport, factor, at));

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const cmd = wheelCommand(pick(event), wheelEnv(latest.current.space.current), gesture.current);
    if (cmd.type === "zoom") zoom(cmd.factor, cursorIn(event.currentTarget as Element | null, event));
    else latest.current.onViewport?.(pan(latest.current.viewport, cmd.dx, cmd.dy));
  };

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    let last = 1;
    const start = (e: Event) => {
      e.preventDefault();
      last = 1;
    };
    const change = (e: Event) => {
      e.preventDefault();
      const g = e as SafariGesture;
      const factor = pinchStep(last, g.scale);
      if (factor === undefined) return;
      last = g.scale;
      zoom(factor, cursorIn(el, g));
    };
    const end = (e: Event) => e.preventDefault();
    el.addEventListener("gesturestart", start);
    el.addEventListener("gesturechange", change);
    el.addEventListener("gestureend", end);
    return () => {
      el.removeEventListener("gesturestart", start);
      el.removeEventListener("gesturechange", change);
      el.removeEventListener("gestureend", end);
    };
  }, [svg.current]);

  return { onWheel, svg };
}

function pick(e: WheelEvent & { wheelDeltaX?: number; wheelDeltaY?: number }): WheelLike {
  return { deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, wheelDeltaX: e.wheelDeltaX, wheelDeltaY: e.wheelDeltaY, timeStamp: e.timeStamp, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, shiftKey: e.shiftKey };
}
