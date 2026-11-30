// Zoom, pan and fit (FR-23) as pure functions. screen = world * scale + (tx, ty).
import type { Box, Layout, Point } from "../../model/index.ts";

export interface Viewport {
  tx: number;
  ty: number;
  scale: number;
}

export interface Size {
  w: number;
  h: number;
}

export const IDENTITY: Viewport = { tx: 0, ty: 0, scale: 1 };
export const MIN_SCALE = 0.05;
/** 5 % – 16 000 %, as the reference draw.io version (drawio-reference). */
export const MAX_SCALE = 160;
const FIT_MARGIN = 24;

export const toScreen = (vp: Viewport, [x, y]: Point): Point => [x * vp.scale + vp.tx, y * vp.scale + vp.ty];
export const toWorld = (vp: Viewport, [x, y]: Point): Point => [(x - vp.tx) / vp.scale, (y - vp.ty) / vp.scale];

export function zoomAt(vp: Viewport, factor: number, cursor: Point): Viewport {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, vp.scale * factor));
  const [wx, wy] = toWorld(vp, cursor);
  return { scale, tx: cursor[0] - wx * scale, ty: cursor[1] - wy * scale };
}

export function pan(vp: Viewport, dx: number, dy: number): Viewport {
  return { ...vp, tx: vp.tx + dx, ty: vp.ty + dy };
}

/** Bounding box of all node boxes and route points. */
export function contentBounds(layout: Layout): Box {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const b of Object.values(layout.nodes)) {
    xs.push(b.x, b.x + b.w);
    ys.push(b.y, b.y + b.h);
  }
  for (const e of Object.values(layout.edges)) {
    for (const [x, y] of e.points) {
      xs.push(x);
      ys.push(y);
    }
  }
  if (!xs.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** A viewport that shows the whole content inside the pane, never zoomed in beyond 100 %. */
export function fitView(layout: Layout, pane: Size): Viewport {
  const b = contentBounds(layout);
  const availableW = Math.max(1, pane.w - 2 * FIT_MARGIN);
  const availableH = Math.max(1, pane.h - 2 * FIT_MARGIN);
  const scale = Math.max(MIN_SCALE, Math.min(1, availableW / Math.max(1, b.w), availableH / Math.max(1, b.h)));
  return { scale, tx: pane.w / 2 - (b.x + b.w / 2) * scale, ty: pane.h / 2 - (b.y + b.h / 2) * scale };
}

/** Keeps the scale and moves the box's centre to the pane's centre. */
export function centerOn(vp: Viewport, box: Box, pane: Size): Viewport {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return { scale: vp.scale, tx: pane.w / 2 - cx * vp.scale, ty: pane.h / 2 - cy * vp.scale };
}
