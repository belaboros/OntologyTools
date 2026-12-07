// @vitest-environment jsdom
// T18 / AC-18: wheel, pinch and drag-pan (spec 0002 FR-18; drawio-reference S38 - S43, X-10).
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ORTHOGONAL } from "../../support/guide.ts";
import type { DiagramNode, Layout } from "../../../src/model/index.ts";
import { DiagramView, MAX_SCALE, MIN_SCALE } from "../../../src/ui/diagram/index.ts";
import { isTrackpad, pinchStep, wheelCommand, ZOOM_FACTOR, type WheelEnv, type WheelGesture, type WheelLike } from "../../../src/ui/diagram/wheel.ts";

const chromeMac: WheelEnv = { zoomWheel: true, mac: true, firefox: false, space: false };
const safari: WheelEnv = { ...chromeMac, zoomWheel: false };
const wheel = (e: Partial<WheelLike>): WheelLike => ({ deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, timeStamp: 0, ...e });
const mouse = (dy: number, extra: Partial<WheelLike> = {}) => wheel({ deltaY: dy, wheelDeltaX: 0, wheelDeltaY: -1.2 * dy, ...extra });
const trackpad = (dx: number, dy: number, extra: Partial<WheelLike> = {}) => wheel({ deltaX: dx, deltaY: dy, wheelDeltaX: Math.trunc(-3 * dx), wheelDeltaY: Math.trunc(-3 * dy), ...extra });

describe("wheel classification and dispatch (S38 - S43)", () => {
  it("tells a Chromium trackpad from a mouse wheel by the legacy wheelDelta; Firefox by the delta mode", () => {
    expect(isTrackpad(trackpad(0, 4), chromeMac)).toBe(true);
    expect(isTrackpad(mouse(100), chromeMac)).toBe(false);
    expect(isTrackpad(wheel({ deltaY: 3, deltaMode: 1 }), { ...chromeMac, firefox: true })).toBe(false);
    expect(isTrackpad(wheel({ deltaY: 12, deltaMode: 0 }), { ...chromeMac, firefox: true })).toBe(true);
  });

  it("S38: a two-finger trackpad scroll pans", () => {
    expect(wheelCommand(trackpad(6, 10), chromeMac)).toEqual({ type: "pan", dx: -6, dy: -10 });
  });

  it("S38: a vertical trackpad scroll pans when the integer wheelDelta is not exactly 3x a fractional delta", () => {
    for (const dy of [0.25, 1.5, 3.7, -12.3, 80.1]) {
      expect(wheelCommand(trackpad(0, dy), chromeMac)).toEqual({ type: "pan", dx: 0, dy: -dy });
    }
    // Off by one, from rounding in the browser.
    expect(wheelCommand(wheel({ deltaY: 28, wheelDeltaX: 0, wheelDeltaY: -83 }), chromeMac)).toEqual({ type: "pan", dx: 0, dy: -28 });
  });

  it("S38/S39: the first event decides the device for the whole gesture, until a pause of more than 250 ms", () => {
    const gesture: WheelGesture = {};
    const odd = { deltaY: 40, wheelDeltaX: 0, wheelDeltaY: -100 };
    expect(wheelCommand(trackpad(0, 4, { timeStamp: 1000 }), chromeMac, gesture).type).toBe("pan");
    expect(wheelCommand(wheel({ ...odd, timeStamp: 1250 }), chromeMac, gesture).type).toBe("pan");
    expect(wheelCommand(wheel({ ...odd, timeStamp: 1500 }), chromeMac, gesture).type).toBe("pan");
    expect(wheelCommand(mouse(100, { timeStamp: 1751 }), chromeMac, gesture).type).toBe("zoom");
  });

  it("S39: a plain mouse wheel zooms one ×1.2 step; on a browser without detection it scrolls", () => {
    expect(ZOOM_FACTOR).toBe(1.2);
    expect(wheelCommand(mouse(-100), chromeMac)).toEqual({ type: "zoom", factor: 1.2 });
    expect(wheelCommand(mouse(100), chromeMac)).toEqual({ type: "zoom", factor: 1 / 1.2 });
    expect(wheelCommand(mouse(100), safari)).toEqual({ type: "pan", dx: 0, dy: -100 });
  });

  it("S40: Alt+wheel scrolls vertically, Alt+Shift+wheel horizontally", () => {
    expect(wheelCommand(mouse(100, { altKey: true }), chromeMac)).toEqual({ type: "pan", dx: 0, dy: -100 });
    expect(wheelCommand(mouse(100, { altKey: true, shiftKey: true }), chromeMac)).toEqual({ type: "pan", dx: -100, dy: 0 });
  });

  it("S41/S42/S43: Cmd/Ctrl+wheel zooms by a step, a pinch (Ctrl with a trackpad delta) smoothly, Space+wheel zooms", () => {
    expect(wheelCommand(mouse(-100, { metaKey: true }), chromeMac)).toEqual({ type: "zoom", factor: 1.2 });
    expect(wheelCommand(mouse(-100, { ctrlKey: true }), safari)).toEqual({ type: "zoom", factor: 1.2 });
    const pinch = wheelCommand(wheel({ deltaY: -2.5, ctrlKey: true }), chromeMac);
    expect(pinch.type).toBe("zoom");
    expect(pinch.type === "zoom" && pinch.factor > 1 && pinch.factor < 1.2).toBe(true);
    expect(wheelCommand(trackpad(0, -4), { ...chromeMac, space: true })).toEqual({ type: "zoom", factor: 1.2 });
  });

  it("S42 Safari: a gesture zooms one step each time its scale moves more than 0.2", () => {
    expect(pinchStep(1, 1.1)).toBeUndefined();
    expect(pinchStep(1, 1.25)).toBe(1.2);
    expect(pinchStep(1, 0.7)).toBe(1 / 1.2);
  });

  it("zoom range is 5 % – 16 000 %", () => {
    expect(MIN_SCALE).toBe(0.05);
    expect(MAX_SCALE).toBe(160);
  });
});

const nodes: DiagramNode[] = [{ key: "A", kind: "class", label: "A", iri: "A", level: 1 }];
const layout: Layout = { nodes: { A: { x: 0, y: 0, w: 100, h: 40 } }, edges: {} };
afterEach(cleanup);

describe("wheel in the view (AC-18)", () => {
  function setup() {
    const onEdit = vi.fn();
    const onViewport = vi.fn();
    const utils = render(<DiagramView guide={ORTHOGONAL} graph={{ nodes, edges: [] }} layout={layout} onEdit={onEdit} onSelect={() => undefined} onViewport={onViewport} mac />);
    return { svg: utils.container.querySelector("svg")!, onEdit, onViewport };
  }

  it("trackpad scroll pans without editing; mouse wheel and Cmd+wheel zoom around the cursor", () => {
    const { svg, onEdit, onViewport } = setup();
    fireEvent.wheel(svg, { deltaX: 0, deltaY: 30, deltaMode: 0, wheelDeltaY: -90, clientX: 50, clientY: 50 });
    expect(onViewport).toHaveBeenLastCalledWith({ tx: 0, ty: -30, scale: 1 });
    fireEvent.wheel(svg, { deltaY: -100, deltaMode: 0, metaKey: true, clientX: 200, clientY: 100 });
    const vp = onViewport.mock.lastCall![0];
    expect(vp.scale).toBeCloseTo(1.2);
    expect(200 - vp.tx).toBeCloseTo(200 * 1.2); // the world point under the cursor stays under it
    expect(onEdit).not.toHaveBeenCalled();
  });
});
