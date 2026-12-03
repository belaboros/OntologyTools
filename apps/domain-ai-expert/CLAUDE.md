# App: domain-ai-expert

This file adds to the root `CLAUDE.md`; everything there applies here too. Purpose: Answers questions about one local OWL Turtle ontology in a browser chat, citing stated and inferred triples with their reasoning chains.

## Where things live for this app

| Path | What it holds |
|------|---------------|
| `apps/domain-ai-expert/docs/architecture/architecture.md` | This app's internal architecture: its components and runtime flows |
| `apps/domain-ai-expert/docs/architecture/components.json` | This app's components and their allowed dependencies (paths are relative to the repo root) |
| `apps/domain-ai-expert/docs/architecture/adr/` | Decisions that concern this app only, cited as `domain-ai-expert/ADR-NNNN` |
| `apps/domain-ai-expert/docs/specs/` | Specs whose scope is this app only. Ideas always live in the root `docs/ideas/` |
| `apps/domain-ai-expert/.env.example` | Variables this app adds to, or overrides in, the root `.env.example` |

## Rules specific to working in an app

1. **Never import from another app.** Use libraries from `libs/` (listed in this app's `mayDependOn` in the root `docs/architecture/components.json`) or a shared dataset through its contract.
2. **Shared data goes through contracts.** This app writes only the datasets it owns and reads others only as described in `libs/contracts/<dataset>/`. A new read or write is a change to the root `components.json` (and possibly a root ADR).
3. **Decide where a decision belongs.** If it changes anything another app can see (a contract, libraries, a base env variable, repo tooling), it is a root ADR; otherwise an app ADR here.
4. **Configuration comes from the environment**, loaded by `tools/env/with-env.sh domain-ai-expert`. Never read `.env` files from code paths of your own, never hard-code secrets.

## Commands

Tech stack (plan 0008, root ADR-0021, ADR-0001–0004): TypeScript; Node.js server with built-in `http`; browser UI in Preact bundled by Vite; N3.js (Turtle), own rule reasoner, `@anthropic-ai/sdk` (Claude), zod, yaml; Vitest (unit, component) and Playwright (e2e). These commands work once T1 of plan 0008 is done.

| What | Command (from the repo root) |
|------|------------------------------|
| Install | `npm install` |
| Build | `npm run build -w apps/domain-ai-expert` |
| Run | `tools/env/with-env.sh domain-ai-expert -- npm start -w apps/domain-ai-expert -- [<file.ttl>] [--root <dir>]` |
| Unit tests | `npm test -w apps/domain-ai-expert` (never calls the live API; uses `test/fixtures/recordings/`) |
| End-to-end tests | `npm run e2e -w apps/domain-ai-expert` (replay client) |
| Golden evaluation (live API, costs money) | `tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- [--golden <file>] [--ontology <file>] [--pass-rate <percent>] [--only <ids>] [--record <dir>]`; defaults: `eval/golden.yaml`, `test/fixtures/acme-v2.owl.ttl`, 90 %; exit 0 at or above the pass rate, 1 below, 2 without `ANTHROPIC_API_KEY` (spec 0010) |
| Reference check (offline, free) | `npm run eval -w apps/domain-ai-expert -- --offline [--golden <file>] [--ontology <file>]`: required IRIs exist and reference verdicts hold with the reasoner; no key, no network; exit 0 or 1 |
| Lint | `npm run lint -w apps/domain-ai-expert` |

App rules:
- The `.ttl` is read once and never written. EXCLUDED elements are dropped before reasoning; nothing else filters by status (ADR-0001, FR-12).
- Truth is decided by code: entailment and contradiction by `reasoner`, citation existence by `citations`, verdicts by `check_statement` (ADR-0002, ADR-0003). Never let the model's text set a verdict or a stated/inferred label.
- The citation notation is rendered and parsed only in `src/graph/notation.ts`; tools and verifier both use it.
- Claude is called only through the `model-client` port; tests use the replay client and never the network. The end-to-end tests start the real server with `NODE_ENV=test` and `DOMAIN_EXPERT_REPLAY_DIR=<folder>`: it then replays the `*.json` recordings in that folder, in file-name order, instead of calling Claude (`src/server/model.ts`). This hook is for tests only, is ignored with a warning unless `NODE_ENV=test`, and is deliberately not in `.env.example`. The API key is read only by the SDK constructor and never logged or sent to the browser (AC-21).
- Every inferred triple has exactly one deterministic derivation; a new rule gets a name in `RULES`, a fixture and an expected-output test (AC-3).
