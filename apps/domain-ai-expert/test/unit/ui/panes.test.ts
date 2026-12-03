import { describe, expect, it } from "vitest";
import { initialPanes, layout, onWindowWidth, resizeBy, SIZES, toggleFold, type Panes } from "../../../src/ui/panes.ts";

const panes = (over: Partial<Panes> = {}): Panes => ({ ...initialPanes({ width: 280, folded: false }, { width: 420, folded: false }, 1600), ...over });

describe("pane sizes (spec 0009 plan)", () => {
  it("uses the plan's sizes", () => {
    expect(SIZES).toEqual({ options: { width: 280, min: 200, max: 480 }, element: { width: 420, min: 280, max: 720 }, strip: 28, handle: 6, chatMin: 480, autoFold: 1000 });
  });
});

describe("layout (AC-13, AC-16)", () => {
  it("three columns fill the window; a narrower window narrows only the chat", () => {
    expect(layout(panes(), 1600, true)).toEqual({ options: { width: 280, folded: false }, element: { width: 420, folded: false, hidden: false }, chat: 900 });
    expect(layout(panes(), 1200, true).chat).toBe(500);
    expect(layout(panes(), 1200, true).element.width).toBe(420);
  });

  it("a hidden element panel takes no width", () => {
    expect(layout(panes(), 1600, false)).toEqual({ options: { width: 280, folded: false }, element: { width: 0, folded: false, hidden: true }, chat: 1320 });
  });

  it("clamps stored widths to min/max, then narrows the element panel first to keep the chat's minimum", () => {
    const wide = panes({ options: { width: 900, folded: false }, element: { width: 50, folded: false } });
    expect(layout(wide, 1600, true).options.width).toBe(480);
    expect(layout(wide, 1600, true).element.width).toBe(280);
    const big = panes({ element: { width: 720, folded: false } });
    expect(layout(big, 1100, true).element.width).toBe(1100 - 280 - 480);
    const both = panes({ options: { width: 480, folded: false }, element: { width: 720, folded: false } });
    const l = layout(both, 1000, true);
    expect(l.element.width).toBe(280);
    expect(l.options.width).toBe(1000 - 280 - 480);
    expect(l.chat).toBe(480);
  });
});

describe("resizing (AC-16)", () => {
  it("drags the inner edge within min and max (the element panel's inner edge is its left one)", () => {
    expect(resizeBy(panes(), "element", 420, -100).element.width).toBe(520);
    expect(resizeBy(panes(), "element", 420, -1000).element.width).toBe(720);
    expect(resizeBy(panes(), "element", 420, 1000).element.width).toBe(280);
    expect(resizeBy(panes(), "options", 280, 100).options.width).toBe(380);
    expect(resizeBy(panes(), "options", 280, -500).options.width).toBe(200);
  });
});

describe("folding and auto-fold (AC-15, AC-17)", () => {
  it("folds a panel to a strip and unfolds it again", () => {
    const folded = toggleFold(panes(), "options", 1600);
    expect(folded.options.folded).toBe(true);
    expect(layout(folded, 1600, true).options).toEqual({ width: SIZES.strip, folded: true });
    expect(layout(folded, 1600, true).chat).toBe(1600 - 28 - 420);
    expect(layout(toggleFold(folded, "options", 1600), 1600, true).options).toEqual({ width: 280, folded: false });
  });

  it("below 1000 px both panels fold; widened again, they unfold", () => {
    let p = onWindowWidth(panes(), 900);
    expect(layout(p, 900, true).options.folded).toBe(true);
    expect(layout(p, 900, true).element.folded).toBe(true);
    expect(p.options.folded).toBe(false);
    p = onWindowWidth(p, 1300);
    expect(layout(p, 1300, true).options.folded).toBe(false);
    expect(layout(p, 1300, true).element.folded).toBe(false);
  });

  it("a user-folded panel stays folded when widened", () => {
    let p = toggleFold(panes(), "options", 1600);
    p = onWindowWidth(p, 900);
    p = onWindowWidth(p, 1600);
    expect(layout(p, 1600, true).options.folded).toBe(true);
    expect(layout(p, 1600, true).element.folded).toBe(false);
  });

  it("a panel unfolded while narrow stays open until the window crosses the threshold again", () => {
    let p = onWindowWidth(panes(), 900);
    p = toggleFold(p, "element", 900);
    expect(layout(p, 900, true).element.folded).toBe(false);
    p = onWindowWidth(p, 950);
    expect(layout(p, 950, true).element.folded).toBe(false);
    p = onWindowWidth(p, 1200);
    p = onWindowWidth(p, 900);
    expect(layout(p, 900, true).element.folded).toBe(true);
  });

  it("a panel folded while narrow is remembered as folded by the user", () => {
    let p = onWindowWidth(panes(), 900);
    p = toggleFold(p, "element", 900);
    p = toggleFold(p, "element", 900);
    expect(p.element.folded).toBe(true);
    expect(layout(onWindowWidth(p, 1600), 1600, true).element.folded).toBe(true);
  });
});
