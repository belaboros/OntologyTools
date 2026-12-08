---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"
  - "**/package.json"
  - "**/tsconfig*.json"
  - ".pre-commit-config.yaml"
---

# js-ts (TypeScript/JavaScript, ADR-1019)

npm workspaces (`apps/*`, `libs/*`), one root `package-lock.json`. Run from the repo root:

- Install: `npm ci` (the `js-ts-tools` pre-commit hook stops a commit with this command when the tools are missing or older than `package-lock.json`)
- The gate is `.pre-commit-config.yaml`; CI runs it in the `Pre-commit hooks (all files)` job of `security.yml`, with Node set up (template ADR-0019, spec 0012)
- Lint + complexity (ESLint; CC warn > 10, fail > 15): `npm run lint:eslint`
- Boundaries + cycles (dependency-cruiser, rules built from both `components.json` levels): `npm run lint:deps`
- Both: `npm run lint` · Type check every workspace: `npm run typecheck` · Unit tests of every workspace: `npm run test:workspaces` · Everything (workspaces, then `test:tools`, even if the first fails): `npm test`
- Dependency audit: `npm run audit`
- Metrics for one level: `node tools/quality/js-ts/metrics.mjs <components.json>`; merge and render: `node tools/quality/arch-metrics/render.mjs <metrics-dir> <architecture.md> <title> <snapshot.json>...`
- Tests of repo tooling (`node:test`, `tools/**/*.test.mjs`; also part of `npm test`): `npm run test:tools` (plan 0005, ADR-1020)
- Speed limits in unit tests: write them as `budget(ms)` from the app's `test/support/perf-budget.ts`; CI multiplies them, and each app's default test timeout (`testTimeout: budget(5000)` in `vite.config.ts`), by `PERF_BUDGET_FACTOR` (ADR-1023)
- Imports between TypeScript files use the `.ts` extension (`import { x } from "./x.ts"`), so Node runs server code directly and dependency-cruiser resolves every edge.
