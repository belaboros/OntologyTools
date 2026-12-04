# ADR-1023: Speed limits in unit tests scale by a CI factor

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-04
- **Related:** spec [0012](../../specs/0012-fix-ci-pre-commit-job/spec.md) (FR-6, AC-6), idea 0012 Q10 and Q14; template ADR-0019; ADR-1019

## Context
Some unit tests check speed requirements from the specs with fixed limits: auto-layout of the 200-element fixture in under 3 s (`ontology-diagram-editor`, spec 0001 FR-10 and spec 0004 AC-14) and re-rendering 20 answers in under 100 ms (`domain-ai-expert`, spec 0009). On a developer machine they pass easily. On GitHub's shared runners they sometimes took 1.1–1.5× as long (4.3 s, 3.9 s, 113 ms), and one test hit vitest's fixed 5 s timeout. So the CI gate went red without a real regression. Once branch protection requires the gate, a flaky red blocks every PR.

## Decision
1. Speed limits in unit tests are written as `budget(ms)`, a small helper in each app's `test/support/perf-budget.ts`: `ms` × `PERF_BUDGET_FACTOR` when that variable is a number ≥ 1, else `ms`. The timeouts of those tests use `budget` too, so a scaled limit isn't cut off by vitest's 5 s default.
2. Locally the variable is unset, so the limits are exactly the specs'. The CI job **Pre-commit hooks (all files)** sets `PERF_BUDGET_FACTOR: "3"`.
3. `PERF_BUDGET_FACTOR` is a test-only variable. It isn't app configuration, so it isn't in any `.env.example` (ADR-0012 covers app configuration).
4. Each app keeps its own copy of the helper. A library for a five-line test helper would add coupling for nothing (ADR-0015).

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Skip speed tests when `CI=true` | Simplest | CI never notices even a 10× slowdown | Loses the check entirely |
| Raise the limits in the tests | One number per test | Changes the spec's requirement silently, also on fast machines | The spec is the source of truth (rule 3) |
| Retry failing speed tests | Fewer reds | Hides real regressions that are only sometimes slow; doubles the time | Noise becomes harder to see, not gone |
| One app ADR per app (offered in idea Q10) | Decision stays in each app | The same rule twice; the CI variable is repo-wide, so other apps notice it | Rule 5: a root decision |

## Consequences
- **Positive:** a green CI is stable, and a large slowdown (more than about 3× the spec) still fails.
- **Negative / trade-offs:** CI checks the speed requirements only loosely; the exact limits are checked only on developer machines. A new speed test has to use `budget` to be stable in CI.
- **Follow-up:** `security.yml` sets the factor; `CLAUDE.md` (js-ts conventions) mentions it. If runners get slower, change the factor in one place, through a new ADR.
