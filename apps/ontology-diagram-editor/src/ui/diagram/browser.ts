// Browser-only helpers of the diagram view: ELK in a Web Worker, so auto-layout never blocks the
// UI thread (plan risk "ELK blocks the UI thread"), and text widths measured with a canvas in the
// font the SVG draws, fallbacks included (spec 0007 edge case "font the browser does not have").
import ELK from "elkjs/lib/elk-api.js";
import workerUrl from "elkjs/lib/elk-worker.min.js?url";
import { fontCss, type MeasureFont, type TextMeasurer } from "../../guide/index.ts";

/** Average character width as a share of the font size, where there is no canvas (tests, old browsers). */
const FALLBACK_CHAR_WIDTH = 0.6;

export interface ElkInWorker {
  layout: InstanceType<typeof ELK>["layout"];
}

export function createElkWorker(): ElkInWorker {
  return new ELK({ workerUrl });
}

function canvasContext(): CanvasRenderingContext2D | null {
  try {
    return typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  } catch {
    return null;
  }
}

/** Text width in pixels in a font; falls back to an estimate where there is no canvas. */
export function canvasMeasurer(): TextMeasurer {
  const context = canvasContext();
  if (!context) return (text: string, font: MeasureFont) => text.length * font.size * FALLBACK_CHAR_WIDTH;
  const ctx = context;
  let current = "";
  return (text, font) => {
    const css = fontCss(font);
    if (css !== current) ctx.font = current = css;
    return ctx.measureText(text).width;
  };
}
