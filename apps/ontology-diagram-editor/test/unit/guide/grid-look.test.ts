// Spec 0021 AC-4 (FR-4): columns and rows of the shipped guide are both in the teal of individuals.
import { describe, expect, it } from "vitest";
import { VARIANT_B } from "../../support/guide.ts";

describe("the grid in the shipped guide", () => {
  const { grid, individual } = VARIANT_B.shapes;

  it("AC-4 tints differ, individual's colour", () => {
    expect(grid.column.fill).not.toBe(grid.row.fill);
    for (const bar of [grid.column, grid.row]) {
      expect(bar.stroke.color).toBe(individual.stroke.color);
      expect(bar.text.color).toBe(individual.stroke.color);
    }
  });

  it("columns show behind the rows", () => {
    expect(grid.row.fillOpacity).toBeLessThan(1);
  });
});
