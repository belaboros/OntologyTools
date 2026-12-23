// Spec 0002 FR-19 - FR-21 (AC-19 - AC-21 logic): side pane widths, the diagram's minimum width,
// collapse/restore and browser storage.
import { describe, expect, it } from "vitest";
import {
  clampWidths,
  defaultWidths,
  DIAGRAM_MIN,
  HANDLE,
  loadWidths,
  resizePane,
  saveWidths,
  STORAGE_KEY,
  togglePane,
  type PaneWidths,
} from "../../../src/ui/shell/pane-widths.ts";

const TOTAL = 1200;
const widths = (source: number, details: number): PaneWidths => ({ source, details, sourceBefore: source, detailsBefore: details });

class MemoryStorage {
  items = new Map<string, string>();
  getItem = (k: string) => this.items.get(k) ?? null;
  setItem = (k: string, v: string) => void this.items.set(k, v);
}

const throwing = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
};

describe("pane widths (FR-19 - FR-21)", () => {
  it("defaults: source 38 % of the window, details 300 px", () => {
    expect(defaultWidths(TOTAL)).toEqual({ source: 456, details: 300, sourceBefore: 456, detailsBefore: 300 });
  });

  it("clamp to 0 and to diagram minimum", () => {
    const w = widths(400, 300);
    expect(resizePane(w, "source", -50, TOTAL).source).toBe(0);
    expect(resizePane(w, "details", 0, TOTAL).details).toBe(0);
    const widest = TOTAL - 300 - 2 * HANDLE - DIAGRAM_MIN;
    expect(resizePane(w, "source", 5000, TOTAL).source).toBe(widest);
    expect(resizePane(w, "details", 5000, TOTAL).details).toBe(TOTAL - 400 - 2 * HANDLE - DIAGRAM_MIN);
    expect(resizePane(w, "source", 500, TOTAL)).toMatchObject({ source: 500, details: 300 });
  });

  it("clampWidths shrinks the panes when the window is too narrow for them and the diagram", () => {
    const c = clampWidths(widths(600, 400), 800);
    expect(c.source + c.details + 2 * HANDLE + DIAGRAM_MIN).toBeLessThanOrEqual(800);
    expect(c.source).toBeGreaterThanOrEqual(0);
    expect(c.details).toBeGreaterThanOrEqual(0);
    expect(clampWidths(widths(-5, Number.NaN), TOTAL)).toMatchObject({ source: 0, details: 0 });
  });

  it("toggle 320 → 0 → 320", () => {
    const closed = togglePane(widths(400, 320), "details", TOTAL);
    expect(closed.details).toBe(0);
    expect(togglePane(closed, "details", TOTAL).details).toBe(320);
  });

  it("a pane dragged to 0 is restored by its toggle to its width before the drag", () => {
    const dragged = resizePane(widths(400, 320), "source", 0, TOTAL);
    expect(dragged.source).toBe(0);
    expect(togglePane(dragged, "source", TOTAL).source).toBe(400);
  });

  it("widths 0 and 250 survive a save and a load", () => {
    const storage = new MemoryStorage();
    saveWidths(storage, { source: 0, details: 250, sourceBefore: 400, detailsBefore: 250 });
    expect(JSON.parse(storage.items.get(STORAGE_KEY)!)).toEqual({ source: 0, details: 250, sourceBefore: 400, detailsBefore: 250 });
    expect(loadWidths(storage, TOTAL)).toEqual({ source: 0, details: 250, sourceBefore: 400, detailsBefore: 250 });
  });

  it("storage throws → defaults", () => {
    expect(loadWidths(throwing, TOTAL)).toEqual(defaultWidths(TOTAL));
    expect(() => saveWidths(throwing, widths(1, 2))).not.toThrow();
    expect(loadWidths(undefined, TOTAL)).toEqual(defaultWidths(TOTAL));
  });

  it("stored junk → defaults", () => {
    const storage = new MemoryStorage();
    for (const junk of ["not json", "[1,2]", '{"source":"x","details":3}']) {
      storage.items.set(STORAGE_KEY, junk);
      expect(loadWidths(storage, TOTAL), junk).toEqual(defaultWidths(TOTAL));
    }
  });
});
