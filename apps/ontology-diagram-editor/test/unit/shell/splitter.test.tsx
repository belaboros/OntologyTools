// @vitest-environment jsdom
// T24 (review follow-up, FR-21): a window that is narrowed for a moment clamps the panes on screen
// but does not overwrite the widths remembered in the browser.
import { act, cleanup, render } from "@testing-library/preact";
import { useRef } from "preact/hooks";
import { afterEach, describe, expect, it } from "vitest";
import { STORAGE_KEY } from "../../../src/ui/shell/pane-widths.ts";
import { usePaneWidths } from "../../../src/ui/shell/Splitter.tsx";

let shown: { source: number; details: number } = { source: -1, details: -1 };
function Probe() {
  const ref = useRef<HTMLElement>(null);
  const panes = usePaneWidths(ref);
  shown = panes.widths;
  return <main ref={ref} />;
}

const setWindowWidth = (w: number) => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: w });
  window.dispatchEvent(new Event("resize"));
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("usePaneWidths (FR-21)", () => {
  it("a narrow window does not overwrite the remembered widths", () => {
    const stored = { source: 400, details: 320, sourceBefore: 400, detailsBefore: 320 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1400 });
    render(<Probe />);
    expect(shown).toMatchObject({ source: 400, details: 320 });
    act(() => setWindowWidth(600));
    expect(shown.source + shown.details).toBeLessThan(400 + 320);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ source: 400, details: 320 });
    act(() => setWindowWidth(1400));
    expect(shown).toMatchObject({ source: 400, details: 320 });
  });

  it("opening in a narrow window keeps the remembered widths for later", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ source: 400, details: 320, sourceBefore: 400, detailsBefore: 320 }));
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 600 });
    render(<Probe />);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ source: 400, details: 320 });
    act(() => setWindowWidth(1400));
    expect(shown).toMatchObject({ source: 400, details: 320 });
  });
});
