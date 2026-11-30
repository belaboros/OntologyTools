// Browser-only helpers of the diagram view: ELK in a Web Worker, so auto-layout never blocks the
// UI thread (plan risk "ELK blocks the UI thread"), and label widths measured with a canvas in
// the same font the SVG uses.
import ELK from "elkjs/lib/elk-api.js";
import workerUrl from "elkjs/lib/elk-worker.min.js?url";

export const NODE_FONT = '13px system-ui, -apple-system, "Segoe UI", sans-serif';
const FALLBACK_CHAR_WIDTH = 7.5;

export interface ElkInWorker {
  layout: InstanceType<typeof ELK>["layout"];
}

export function createElkWorker(): ElkInWorker {
  return new ELK({ workerUrl });
}

/** Text width in pixels; falls back to an estimate where there is no canvas (tests, old browsers). */
function canvasContext(): CanvasRenderingContext2D | null {
  try {
    return typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  } catch {
    return null;
  }
}

export function canvasMeasurer(font = NODE_FONT): (text: string) => number {
  const context = canvasContext();
  if (!context) return (text) => text.length * FALLBACK_CHAR_WIDTH;
  context.font = font;
  const ctx = context;
  return (text) => ctx.measureText(text).width;
}
