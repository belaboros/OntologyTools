// @vitest-environment jsdom
// Spec 0021 FR-1, FR-2, FR-5, FR-9, FR-11: the grid section of the details panel, and the panel of a dot.
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CrossingPanel, GridPanel } from "../../../src/session/index.ts";
import { CrossingDetails } from "../../../src/ui/shell/CrossingDetails.tsx";
import { highlightedRanges } from "../../../src/ui/shell/DetailsPanel.tsx";
import { GridSection } from "../../../src/ui/shell/GridSection.tsx";
import { crossingLinks, select, visibleAt } from "../../../src/session/index.ts";
import { makeGrid, openGrid } from "../session/grid-helpers.ts";
import { c1, r1, VIA, W } from "../../support/grids.ts";

afterEach(cleanup);

const CLASSES = [{ key: "R", label: "R", parts: 3 }, { key: "C", label: "C", parts: 2 }, { key: "D", label: "D", parts: 1 }];
const shape: GridPanel = { key: "W", isGrid: false, convert: { enabled: true }, classes: CLASSES, columns: "R", rows: "C", edit: { enabled: true }, bars: { columns: [], rows: [] }, hiddenLinks: [], crossings: [], notes: [] };
const bar = (key: string, earlier: boolean, later: boolean) => ({ key, label: key, earlier, later });
const grid: GridPanel = {
  ...shape,
  isGrid: true,
  columns: "C",
  rows: "R",
  bars: { columns: [bar("LAB", false, true), bar("DEV", true, false)], rows: [bar("A", false, false)] },
  hiddenLinks: ["consists of → LAB"],
  crossings: [{ column: "LAB", row: "A", label: "A × LAB" }],
  notes: ["x is a C and an R; it is drawn as a column."],
};

function show(panel: GridPanel) {
  const commands = { onConvert: vi.fn(), onShape: vi.fn(), onClass: vi.fn(), onMove: vi.fn(), onShapes: vi.fn(), onCrossing: vi.fn() };
  const { rerender } = render(<GridSection panel={panel} {...commands} />);
  return { ...commands, again: (next: GridPanel) => rerender(<GridSection panel={next} {...commands} />) };
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const choice = (name: string) => screen.getByRole<HTMLSelectElement>("combobox", { name });
const pick = (name: string, value: string) => fireEvent.change(choice(name), { target: { value } });

describe("GridSection of a shape", () => {
  it("AC-1 one class: disabled with the reason", () => {
    const reason = "A grid needs parts of two classes; W has parts of C only.";
    show({ ...shape, convert: { enabled: false, reason }, edit: { enabled: false, reason } });
    expect(button("Convert to grid").disabled).toBe(true);
    expect(screen.getAllByText(reason)).toHaveLength(1);
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("converts with the preselected classes, or with those chosen; the other direction's class swaps", () => {
    const { onConvert } = show(shape);
    expect([...choice("Columns").options].map((o) => o.textContent)).toEqual(["R (3)", "C (2)", "D (1)"]);
    fireEvent.click(button("Convert to grid"));
    expect(onConvert).toHaveBeenLastCalledWith({ owner: "W", columns: "R", rows: "C" });
    pick("Columns", "C");
    expect([choice("Columns").value, choice("Rows").value]).toEqual(["C", "R"]);
    pick("Rows", "D");
    fireEvent.click(button("Convert to grid"));
    expect(onConvert).toHaveBeenLastCalledWith({ owner: "W", columns: "C", rows: "D" });
  });

  it("forgets a chosen class that is no longer offered", () => {
    const { again, onConvert } = show(shape);
    pick("Columns", "D");
    again({ ...shape, classes: CLASSES.slice(0, 2) });
    fireEvent.click(button("Convert to grid"));
    expect(onConvert).toHaveBeenLastCalledWith({ owner: "W", columns: "R", rows: "C" });
  });
});

describe("GridSection of a grid", () => {
  it("changes a class, converts back, and lists hidden links, dots and notes", () => {
    const { onClass, onShape, onCrossing } = show(grid);
    expect([choice("Columns").value, choice("Rows").value]).toEqual(["C", "R"]);
    pick("Columns", "R");
    expect(onClass).toHaveBeenCalledWith({ owner: "W", axis: "columns", class: "R" });
    fireEvent.click(button("Convert to shape"));
    expect(onShape).toHaveBeenCalledWith("W");
    fireEvent.click(button("A × LAB"));
    expect(onCrossing).toHaveBeenCalledWith({ grid: "W", column: "LAB", row: "A" });
    screen.getByText("consists of → LAB");
    screen.getByText("x is a C and an R; it is drawn as a column.");
  });

  it("moves a bar, and the focus stays with it", () => {
    const { onMove, again } = show(grid);
    expect([button("Move LAB earlier").disabled, button("Move LAB later").disabled]).toEqual([true, false]);
    button("Move LAB later").focus();
    fireEvent.click(button("Move LAB later"));
    expect(onMove).toHaveBeenCalledWith({ owner: "W", bar: "LAB", by: 1 });
    again({ ...grid, bars: { ...grid.bars, columns: [bar("DEV", false, true), bar("LAB", true, false)] } });
    expect(document.activeElement).toBe(button("Move LAB earlier"));
  });

  it("AC-11 defined at another level: everything disabled, the reason once", () => {
    const here = { enabled: false, reason: "Defined at level 2 (basic)." };
    show({ ...grid, convert: here, edit: here, bars: { columns: [bar("LAB", false, false), bar("DEV", false, false)], rows: [] } });
    expect([button("Convert to shape").disabled, choice("Columns").disabled, choice("Rows").disabled, button("Move LAB later").disabled]).toEqual([true, true, true, true]);
    expect(screen.getAllByText(here.reason)).toHaveLength(1);
    expect(button("A × LAB").disabled).toBe(false);
  });
});

describe("class names (spec 0022 FR-3, FR-5, FR-10)", () => {
  const radio = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });

  it("AC-3 two radio buttons in a named group", () => {
    const { onShapes, again } = show({ ...grid, classShapes: { on: true, enabled: true } });
    screen.getByRole("group", { name: "Class names" });
    expect([radio("Class shapes").checked, radio("Grey text").checked]).toEqual([true, false]);
    fireEvent.click(radio("Grey text"));
    expect(onShapes).toHaveBeenLastCalledWith({ owner: "W", on: false });
    again({ ...grid, classShapes: { on: false, enabled: true } });
    expect([radio("Class shapes").checked, radio("Grey text").checked]).toEqual([false, true]);
    fireEvent.click(radio("Class shapes"));
    expect(onShapes).toHaveBeenLastCalledWith({ owner: "W", on: true });
  });

  it("AC-5 disabled with the reason", () => {
    show({ ...grid, classShapes: { on: false, enabled: false, reason: "C is a frame at level 3 (detailed)." } });
    expect([radio("Class shapes").disabled, radio("Grey text").disabled]).toEqual([true, true]);
    screen.getByText("C is a frame at level 3 (detailed).");
  });

  it("AC-10 the defining level is named once", () => {
    const here = { enabled: false, reason: "Defined at level 2 (basic)." };
    show({ ...grid, convert: here, edit: here, classShapes: { on: true, ...here } });
    expect(radio("Class shapes").disabled).toBe(true);
    expect(screen.getAllByText(here.reason)).toHaveLength(1);
  });

  it("not for a shape that is no grid", () => {
    show(shape);
    expect(screen.queryByRole("radio")).toBeNull();
  });
});

describe("CrossingDetails", () => {
  const panel: CrossingPanel = { dot: { grid: "W", column: "c1", row: "r1" }, title: "r1 × c1", gridLabel: "W", links: [{ key: "e1", label: "r1 via → c1", chosen: false }, { key: "e2", label: "c1 hosts → r1", chosen: true }] };

  it("AC-5 lists the links; choosing one selects it, choosing it again shows all", () => {
    const onSelect = vi.fn();
    render(<CrossingDetails panel={panel} onSelect={onSelect} />);
    screen.getByRole("heading", { name: "r1 × c1" });
    expect(button("c1 hosts → r1").getAttribute("aria-pressed")).toBe("true");
    const dot = { kind: "crossing", grid: "W", column: "c1", row: "r1" };
    fireEvent.click(button("r1 via → c1"));
    expect(onSelect).toHaveBeenLastCalledWith({ ...dot, link: "e1" });
    fireEvent.click(button("c1 hosts → r1"));
    expect(onSelect).toHaveBeenLastCalledWith(dot);
    fireEvent.click(button("Grid W"));
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: ["W"] });
  });

  it("the source highlights all links, then only the chosen one, as for an arrow", async () => {
    const dot = { kind: "crossing" as const, grid: W, column: c1, row: r1 };
    const ranges = async (chosen?: string) => {
      const s = makeGrid(await openGrid(1, `${VIA}:r1 :via :c1 .\n:c1 :hosts :r1 .\n`));
      const links = crossingLinks(visibleAt(s), dot);
      const link = links.find((e) => e.source === chosen)?.key;
      const at = select(s, link ? { ...dot, link } : dot);
      const asArrow = link ? highlightedRanges(s.graph!, { kind: "edge", key: link }) : links.flatMap((e) => highlightedRanges(s.graph!, { kind: "edge", key: e.key }));
      return [highlightedRanges(s.graph!, at.selection, crossingLinks(visibleAt(at), at.selection)), asArrow];
    };
    const [all, asArrows] = await ranges();
    expect(all).toEqual(asArrows);
    const [one, asArrow] = await ranges(r1);
    expect(one).toEqual(asArrow);
    expect(one!.length).toBeGreaterThan(0);
    expect(one!.length).toBeLessThan(all!.length);
  });
});
