// Speed limits in unit and browser tests (spec 0012 FR-6, ADR-1023, ADR-1026): as specified locally, multiplied by
// PERF_BUDGET_FACTOR where CI sets it, because shared runners are slower and vary.

type Env = Record<string, string | undefined>;

/** The time budget in ms for a limit of `ms`: `ms` × PERF_BUDGET_FACTOR (a number ≥ 1), else `ms`. */
export function budget(ms: number, env: Env = process.env): number {
  const factor = Number(env.PERF_BUDGET_FACTOR);
  return Number.isFinite(factor) && factor >= 1 ? ms * factor : ms;
}
