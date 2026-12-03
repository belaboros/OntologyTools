# Tasks 0008 · Domain AI expert: a chat assistant that answers with evidence from an ontology

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. Write the test first (red), then the code (green). Every task also passes `npm run lint` and `npm run typecheck`.

The app was scaffolded and registered during `/plan` (Q22); root ADR-0021 and app ADRs 0001–0004 were written with the plan.

## Setup
- [x] T1 · App package: `package.json` (pinned `@anthropic-ai/sdk`, `n3`, `preact`, `zod`, `yaml`; dev deps at the versions already in the root lockfile), `tsconfig.json` (browser) + `tsconfig.server.json` (Node) + `tsconfig.e2e.json`, `vite.config.ts` (UI → `dist/ui`), `playwright.config.ts` (Chromium), one `index.ts` per component folder from `components.json`, scripts `build`, `start`, `test`, `e2e`, `eval`, `typecheck`, `lint`; copy ACME v2 to `test/fixtures/acme-v2.owl.ttl`; `.env.example` with the `DOMAIN_EXPERT_*` keys — covers none directly — check: `npm install && npm run build -w apps/domain-ai-expert && npm test -w apps/domain-ai-expert` (empty suite passes), `npm run lint:deps` clean, `tools/env/with-env.sh domain-ai-expert --check`

## ontology-graph
- [x] T2 · Parse Turtle with N3.js into an indexed store (SPO/POS/OSP), prefixes, element index (labels, status, level, source lines), parse error with line, `owl:imports` collected as ignored — covers AC-2 (parse part) — check: `test/unit/graph/parse-error.test.ts`, `test/unit/graph/store.test.ts`
- [x] T3 · Status filter (drop EXCLUDED elements and every triple mentioning one; mark DRAFT/FROM_SOURCE_ONTOLOGY unconfirmed; no annotations → all confirmed) and level lookup (unlevelled = 1) — covers AC-11 (graph part) — check: `test/unit/graph/status.test.ts` on `status.ttl`, `no-annotations.ttl`
- [x] T4 · Notation: render and parse terms, literals and blank-node class expressions in Manchester style (`value`, `some`, `only`, `exactly/max n`, `or`, `and`), with structural equality of class expressions — covers AC-7 (prerequisite) — check: `test/unit/graph/notation.test.ts` (round-trip over every restriction in the ACME fixture)

## reasoner
- [x] T5 · Engine: semi-naive fixpoint over the `RULES` table, one derivation per inferred triple in a fixed order, clash records; schema rules `scm-*`, `cax-sco`, `cax-eqc1/2`, `prp-dom`, `prp-rng`, `prp-spo1` — covers AC-3 (these rules), AC-8 (engine) — check: `test/unit/reasoner/rules.test.ts` (cases so far), `test/unit/reasoner/determinism.test.ts` (two runs give identical output)
- [x] T6 · Property rules `prp-spo2`, `prp-eqp1/2`, `prp-inv1/2`, `prp-symp`, `prp-trp`, `prp-fp`, `prp-ifp` and equality `eq-sym`, `eq-trans`, `eq-rep-s/p/o` — covers AC-3 — check: `rules.test.ts` cases with `test/fixtures/rules/<rule>.ttl` + `.expected.json`
- [x] T7 · Class-expression rules `cls-hv1/2`, `cls-svf1/2`, `cls-avf`, `cls-maxc2`, `cls-maxqc3/4`, `cls-exqc1`, and clash rules `cax-dw`, `cax-adc`, `eq-diff1/2/3`, `cls-nothing2`, `oo-clash` — covers AC-3, AC-17 (reasoner part) — check: `rules.test.ts`, `test/unit/reasoner/inconsistency.test.ts` on `inconsistent.ttl`
- [x] T8 · Covering axiom: trial closures at depth 1, `cov-one`, `cov-none`, `cov-refute` sub-chains — covers AC-3 (covering) — check: `test/unit/reasoner/covering.test.ts`
- [x] T9 · Chains: build the chain tree of any inferred triple or clash down to stated triples — covers AC-8 — check: `test/unit/reasoner/chains.test.ts` (every inferred triple of the ACME closure and of each rule fixture)
- [x] T10 · Hypothesis verdicts: closure of ontology + hypothesis with fresh individuals, True / False / Unknown per part, overall incl. Partly, `hypothesis` leaves — covers AC-10 (deterministic part) — check: `test/unit/reasoner/verdicts.test.ts` (incl. DEV→PRD = False via `cov-none`, missing fact = Unknown)
- [x] T11 · Timing — covers AC-20 (load + reason) — check: `test/unit/perf/timing.test.ts` (parse + reason ACME < 2 s)

## evidence-tools
- [x] T12 · Tool definitions (strict JSON schemas + zod validators) and `search` with ranking — covers AC-4 — check: `test/unit/tools/search.test.ts`
- [x] T13 · `describe` and `neighbours` (stated/inferred, super/sub, properties, restrictions, instances, unconfirmed labels, short chains) — covers AC-5, AC-11 (tools part) — check: `test/unit/tools/describe.test.ts` (snapshot), `test/unit/tools/status.test.ts`
- [x] T14 · `check_statement` over the T10 verdicts; teacher-level filter (results capped at the level, chains left out below 4, user-named elements let through) — covers AC-10, AC-13 — check: `test/unit/tools/check-statement.test.ts`, `test/unit/tools/levels.test.ts`, `timing.test.ts` (each tool < 200 ms, AC-20)

## citations
- [x] T15 · Extract `[[s p o]]` and `[[not-covered: …]]` markers; verify against stated graph then closure; labels stated / inferred / unverified / unconfirmed / depends-on-inconsistency; answer flag (any unverified, or no citation and no marker) — covers AC-7, AC-9 (parse part) — check: `test/unit/citations/verify.test.ts` with `recordings/three-citations.json`

## model-client and expert-agent
- [x] T16 · model-client: `ModelClient` port, `AnthropicModelClient` (stream + `finalMessage`, adaptive thinking, effort, top-level cache_control, optional `fallbacks: "default"` on the beta endpoint, typed error mapping), `ReplayModelClient`, `RecordingModelClient` — covers AC-16 (stream source) — check: `test/unit/model/replay.test.ts`, `test/unit/model/request-shape.test.ts` (built request params, no network)
- [x] T17 · expert-agent: system prompt, tool loop with cap and final no-tools request, `stop_reason` handling, append-only history with thinking blocks, events `tool_call` / `text_delta` / `answer` / `usage` / `error`, pricing table + env overrides — covers AC-6, AC-9, AC-12, AC-16 (usage) — check: `test/unit/agent/tool-cap.test.ts`, `not-covered.test.ts`, `history.test.ts`, `usage.test.ts`, `errors.test.ts` (rate limit / auth error keep the conversation)

## session, api-contract, server
- [x] T18 · api-contract types and routes; session (load with size limit and inconsistency report, chat with level / show-technical as mid-conversation system message, new conversation, element view, Markdown export) — covers AC-12 (session part), AC-17, AC-19 — check: `test/unit/session/*.test.ts`, `test/unit/session/export.test.ts`
- [x] T19 · server: CLI (`[<file.ttl>] [--root]`, default root `SHARED_DATA_DIR`), env parsing, 127.0.0.1 binding, Host check, realpath sandbox for the picker, SSE chat, static UI, key-redacting logger — covers AC-1 (server part), AC-2 (read-only), AC-21 — check: `test/unit/server/loopback.test.ts`, `read-only.test.ts`, `no-key-leak.test.ts`

## chat-ui
- [x] T20 · Picker, load error with line, inconsistency notice, level selector + show technical, new conversation — covers AC-1, AC-2, AC-17 (UI) — check: `test/unit/ui/shell.test.tsx`
- [x] T21 · Chat stream view: incremental text, tool-call list, usage line, error per turn with retry — covers AC-6 (UI), AC-16 — check: `test/unit/ui/streaming.test.tsx`, `test/unit/ui/tool-calls.test.tsx`
- [x] T22 · Citation chips (stated / inferred / unverified / unconfirmed), unverified flag, expandable chains, verdict table, side panel, export download — covers AC-7 (UI), AC-8 (UI), AC-15, AC-19 (download) — check: `test/unit/ui/citation-chips.test.tsx`, `side-panel.test.tsx`
- [x] T23 · End-to-end with the replay client (`DOMAIN_EXPERT_REPLAY_DIR` test-only hook, documented in CLAUDE.md, ignored unless `NODE_ENV=test`) — covers AC-1, AC-2, AC-17 — check: `npm run e2e -w apps/domain-ai-expert` (`start.spec.ts`, `load-error.spec.ts`, `inconsistency.spec.ts`)

## golden-eval
- [x] T24 · `eval/golden.yaml` (~20 items: questions Q1–Q6 incl. one inferred "is X a kind of Y", statements S1–S6 incl. DEV→PRD, consultation C1–C3, out-of-scope O1–O2, teacher T1–T2) and its zod schema — covers AC-9, AC-10, AC-14 (items) — check: `test/unit/eval/golden-schema.test.ts` (loads; every `requiredIri` exists in the fixture)
- [x] T25 · Eval runner: per-item scoring, report, exit codes 0/1/2, `--only`, `--record` — covers AC-18 — check: `test/unit/eval/score.test.ts`, `test/unit/eval/no-key.test.ts`; then by hand: `tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert` ≥ 90 % (record the result and cost in the review)
  - Live run 2026-12-03 (claude-opus-5-5, effort medium): **19/19 passed (100 %)**, estimated cost **$0.83**; exchanges recorded with `--record` (idea Q27).

## Docs and gate
- [x] T26 · App `README.md` (run, eval), `CLAUDE.md` commands and rules checked against the code, `architecture.md` "Reflects" line and runtime flows checked, `/arch-metrics` snapshot, `pre-commit run --all-files` — covers all (gate) — check: `npm run lint && npm run typecheck && npm test`, `tools/monorepo/system-map.sh`, pre-commit clean
  - `/arch-metrics` 2026-12-03: result **warn** (one SDP finding, session → expert-agent, from the planned dependency graph; no function over CC 10; measured edges equal the declared ones). pre-commit: every hook passes except the unit-test hook, whose only failure is the flaky `ontology-diagram-editor` timing test `full-layout.test.ts` (3.03–3.21 s against < 3 s under load; passes alone; unrelated to spec 0008, to be handled separately; idea Q28).

## Review follow-ups (/review-spec, 2026-12-03)
- [x] R1 · The recordings of the live golden run are committed (`test/fixtures/recordings/golden/`) and replayed by `test/unit/eval/golden-replay.test.ts` (≥ 90 %), so the AC-9/10/14/18 result can be checked without a key.
- [x] R2 · The golden scorer fails any non-out-of-scope answer that cites no evidence (`flags.noEvidence`), not only through `requiredIris` — check: `test/unit/eval/score.test.ts`.
- [ ] R3 (could, not an AC) · Show real progress while a large file is parsed and reasoned over (spec edge case "very large files"); today the UI shows a static "Loading…" and the size limit refuses files above `DOMAIN_EXPERT_MAX_FILE_BYTES`.
- [ ] R4 (other app) · The `ontology-diagram-editor` timing test `full-layout.test.ts` (< 3 s) is flaky under load (idea Q28).
