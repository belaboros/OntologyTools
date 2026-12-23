// Speed budgets scale by PERF_BUDGET_FACTOR (spec 0012 FR-6, AC-6; ADR-1023).
import { describe, expect, it } from "vitest";
import { budget } from "../../support/perf-budget.ts";

describe("budget (spec 0012, AC-6)", () => {
  it("keeps the limit as specified without a factor", () => {
    expect(budget(3000, {})).toBe(3000);
  });

  it("multiplies the limit by the factor CI sets", () => {
    expect(budget(3000, { PERF_BUDGET_FACTOR: "3" })).toBe(9000);
    expect(budget(100, { PERF_BUDGET_FACTOR: "1.5" })).toBe(150);
  });

  it("ignores a factor that is not a number of at least 1", () => {
    for (const bad of ["", "abc", "0", "0.5", "-2"]) expect(budget(100, { PERF_BUDGET_FACTOR: bad })).toBe(100);
  });
});
