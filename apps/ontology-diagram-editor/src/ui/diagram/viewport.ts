// Zoom, pan and fit (FR-23) are the package's; centring one box is the app's own.
import type { Viewport } from "@diagram-layout/diagram-editor";
import type { Box } from "../../model/index.ts";

export { fitView, zoomAt, type Viewport } from "@diagram-layout/diagram-editor";

export interface Size {
  w: number;
  h: number;
}

export const IDENTITY: Viewport = { tx: 0, ty: 0, scale: 1 };

/** Keeps the scale and moves the box's centre to the pane's centre. */
export function centerOn(vp: Viewport, box: Box, pane: Size): Viewport {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return { scale: vp.scale, tx: pane.w / 2 - cx * vp.scale, ty: pane.h / 2 - cy * vp.scale };
}
