# ADR-1019: Introduce TypeScript/JavaScript and its quality gate

- **Status:** accepted; its CI job (`quality.yml`, the "GitHub Actions job `quality`" in Hooks) is superseded by template [ADR-0019](0019-one-ci-gate-for-every-language.md)
- **Scope:** system
- **Date:** 2026-11-29
- **Related:** ADR-0005, ADR-0006, ADR-0008, ADR-0010, ADR-1018; spec [0001](../../../apps/ontology-diagram-editor/docs/specs/0001-ontology-drawing-app/spec.md) (plan Q18: TypeScript end-to-end)

## Context
Plan 0001 builds the first app, `ontology-diagram-editor`, in TypeScript: a Node.js server and a browser UI. ADR-0006 says no code in a language may be written until the language has a quality gate: complexity limits, boundary rules generated from the `components.json` files at both levels, a metrics collector for `/arch-metrics`, hooks from the editor to CI, and (ADR-0008) security checks. The gate is repo-wide, so every later app or library in TypeScript or JavaScript uses the same setup (ADR-0010).

## Decision
We will register the language `js-ts` (`.ts .tsx .mts .cts .js .jsx .mjs .cjs`) with this gate:

| Need | Tool (version pinned on 2026-11-29) | How |
|------|------|-----|
| Package manager | npm 11 workspaces (`apps/*`, `libs/*`), one root `package-lock.json` | `pnpm` is not installed; npm ships with Node and is enough for a few workspaces |
| Language | TypeScript 6.0.3 | 7.x (the native port) is not yet supported by typescript-eslint (`<6.1.0`) |
| Lint + complexity | ESLint 10.16.0 + typescript-eslint 8.74.0 | `complexity` error above 15; the same built-in rule, registered again as `local/complexity-warn`, warns above 10; `max-depth` 4, `max-params` 5, `max-lines-per-function` 80 (warn) |
| Static security | eslint-plugin-security 4.2.1 | `recommended` config; `detect-object-injection` off for TypeScript files only (every typed index would be flagged; the type checker constrains keys) |
| Boundaries and cycles | dependency-cruiser 18.9.0 | `.dependency-cruiser.cjs` builds its rules **when it loads** from the root and every app `components.json`: no app → other app, only `mayDependOn` libraries through `public` entry points, no library → app, in-app components only to their `mayDependOn` through `public`, `no-circular` |
| Tests | Vitest (per workspace, pinned by each app) | root `npm test` runs every workspace's `test` script |
| Metrics collector | `tools/quality/js-ts/metrics.mjs <components.json>` | dependency-cruiser's API for the module graph, ESLint's `complexity` rule for CC, the TypeScript compiler API for abstractness; prints the snapshot schema of `metrics/README.md` |
| Merge/render for `/arch-metrics` | `tools/quality/arch-metrics/render.mjs` | merges collector snapshots per level, writes `history/<date>.json`, `latest.md` and the coupling diagram; language-independent |
| Dependency audit | `npm audit --audit-level=high` | pre-commit and CI |
| Hooks | pre-commit (local hooks), Claude `PostToolUse` lint hook, GitHub Actions job `quality`, Dependabot `npm` with a 7-day cooldown | |

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| pnpm workspaces | Stricter dependency isolation, faster | Not installed; one more tool to bootstrap | npm is enough at this size |
| TypeScript 7 | Much faster type checking | No typescript-eslint support yet | Revisit when typescript-eslint supports it |
| eslint-plugin-boundaries instead of dependency-cruiser | In-editor feedback | Weaker cycle detection; no graph output for metrics | dependency-cruiser gives cycles and the graph for the collector too |
| A generated, committed dependency-cruiser config | Config visible as plain rules | Has to be regenerated and can drift | Computing the rules at load time can never drift |
| Biome instead of ESLint | One fast tool | No security plugin, fewer complexity controls | ESLint covers complexity, depth, params and security |

## Consequences
- **Positive:** any TypeScript or JavaScript written anywhere in the repo is linted, boundary-checked and measured the same way, from the editor hook to CI.
- **Negative / trade-offs:** `npm install` at the root is needed before the gate runs; pre-commit's local hooks rely on `node_modules/`.
- **Follow-up:** `tools/quality/languages.json` entry; `eslint.config.mjs`, `.dependency-cruiser.cjs`, root `package.json`; pre-commit hooks; `.claude/settings.json` PostToolUse hook; `.github/workflows/quality.yml`; Dependabot `npm` entry; commands in the root `CLAUDE.md`.
