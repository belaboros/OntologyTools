# Plan 0008 · Domain AI expert: a chat assistant that answers with evidence from an ontology

- **Status:** done
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-03

## Approach

**TypeScript end-to-end, the same stack as `ontology-diagram-editor`** (Node with built-in `http`, Preact + Vite, N3.js, zod, Vitest, Playwright), plus the official **`@anthropic-ai/sdk`**. Unlike the diagram editor, **the server does the work** and the browser is a thin chat view ([domain-ai-expert/ADR-1004](../../architecture/adr/1004-server-side-session-thin-chat-view.md)): the API key must stay on the server, and the tool loop runs where the ontology and the reasoner are.

The design rests on one idea: **the model never decides what is true. It searches and explains, and deterministic code checks every claim.**

1. **Load.** The user picks one `.ttl` (argument or picker under `SHARED_DATA_DIR`). `ontology-graph` parses it read-only with N3.js into an indexed triple store with each element's labels, `:status`, `:level` and source lines. Elements with status EXCLUDED, and every triple that mentions one, are dropped **before** reasoning, so nothing can be inferred from them (FR-12).
2. **Reason.** `reasoner` is our own forward-chaining rule engine ([domain-ai-expert/ADR-1001](../../architecture/adr/1001-own-rule-reasoner-with-provenance.md)). It runs named rules (RDFS, the OWL 2 RL subset from FR-3 with the Q23 additions, and the covering-axiom rule) semi-naively to a fixpoint. Each inferred triple stores **one** derivation: the rule name and its premise triples, the first one found in a fixed rule and triple order, so chains are the same on every run. Clashes (e.g. disjoint classes, or `sameAs` between distinct individuals) are recorded as inconsistencies with their chains (FR-18). ACME v2 loads and closes in well under 2 s.
3. **Ask.** `expert-agent` runs a **manual streaming tool loop** against Claude through the `model-client` port: system prompt + tools (prompt-cached) + conversation history. It stops at `DOMAIN_EXPERT_MAX_TOOL_CALLS` (default 10). At the cap it sends one last request with `tool_choice: {type: "none"}`, asking for an answer from the evidence gathered so far, and adds a "cap reached" note (FR-6, AC-6). The tools stay defined in that request, because the history holds `tool_use` blocks (the API rejects those without `tools`) and the cached prefix stays intact (clarified at `/implement`, T17).
4. **Tools** (`evidence-tools`), each with a strict JSON schema, its input validated with zod, its output JSON:
   - `search(terms[], limit)`: keyword search over local name, `rdfs:label`, `rdfs:comment`, `skos:definition` and other literal annotations, case-insensitive. Score: exact label > exact local name > label prefix > word match in label/local name > match in definition/comment (FR-4).
   - `describe(iri)`: stated and inferred triples about an element, super- and subclasses (direct and inferred), properties with domain/range, restrictions (rendered in Manchester style, see below), instances (FR-5).
   - `neighbours(iri, depth ≤ 3)`: the element's surroundings, up to depth 3 (FR-5).
   - `check_statement(parts[])`: verdicts decided by the reasoner (FR-11, [domain-ai-expert/ADR-1003](../../architecture/adr/1003-verdicts-decided-by-the-reasoner.md)).
   Every returned triple carries `stated` / `inferred`, `unconfirmed` (DRAFT / FROM_SOURCE_ONTOLOGY), and for inferred triples a short chain, except under a teacher level below 4, where the chain is left out of the tool result (the UI still shows it, see AC-13). Results are filtered to the chosen teacher level (FR-14). Elements the user named in the current message are exempt from that filter.
5. **Cite.** The system prompt makes the model cite every claim inline as `[[subject predicate object]]`, using the prefixed names and restriction notation the tools returned ([domain-ai-expert/ADR-1002](../../architecture/adr/1002-inline-triple-citations-verified-on-the-server.md)). When the evidence is not enough, it ends with the marker `[[not-covered: <what is missing>]]` (FR-10).
6. **Verify.** When the answer is complete, `citations` parses every marker, resolves prefixes, matches it against the stated graph (blank-node restrictions compared by structure), then against the closure. It marks each citation **stated**, **inferred** (with chain), or **unverified**, adds **unconfirmed** and **depends on inconsistency** labels, and flags the answer if any citation is unverified or if there are none and no not-covered marker (FR-7–FR-9).
7. **Stream.** `POST /api/chat` answers with Server-Sent Events: `tool_call`, `text_delta`, `answer` (text + verified citations + verdict table + flags), `usage` (input/output/cache tokens, estimated cost, elapsed ms), `error`. The browser shows text as it streams. At `answer` it replaces the markers with citation chips (stated/inferred/unverified, expandable chains); clicking an IRI opens the side panel (FR-16, FR-17).

**Why this shape.** The spec's reliability promise is only testable if truth is decided by code: the reasoner decides entailment and contradiction, the verifier decides whether a cited triple exists, and the model's job (choosing searches, splitting statements, explaining) is the part that can fail visibly without failing silently. Owning the reasoner is what makes exact chains and the covering-axiom rule cheap. A JS library would hand us proofs in its own format or none, and nothing does case analysis over unions in the shape Q20 asks for.

### Reasoner details

- **Rules** (W3C OWL 2 RL names where they exist): `scm-sco`, `scm-spo`, `scm-eqc1/2`, `scm-eqp1/2`, `scm-dom1/2`, `scm-rng1/2`, `cax-sco`, `cax-eqc1/2`, `prp-dom`, `prp-rng`, `prp-spo1`, `prp-spo2` (property chains; ACME's `:nextStep` uses one), `prp-eqp1/2`, `prp-inv1/2`, `prp-symp`, `prp-trp`, `prp-fp`, `prp-ifp`, `eq-sym`, `eq-trans`, `eq-rep-s/p/o`, `cls-hv1/2`, `cls-svf1/2`, `cls-avf`, `cls-maxc2`, `cls-maxqc3/4` (also applied to `qualifiedCardinality 1`, rule `cls-exqc1`). Clash rules (produce inconsistencies, not triples): `cax-dw`, `cax-adc`, `eq-diff1/2/3`, `cls-nothing2`, `oo-clash` (an individual of a `oneOf` class that is different from every member; beyond RL). The list is a typed constant `RULES`; AC-3 has one test per entry.
- **Covering axiom** (`cov-one` / `cov-none`, Q20): for each individual `x` of type `C` with `C ⊑ unionOf(A1 … An)` (stated or inherited through `scm-sco`), run a **trial closure** of the graph plus `x a Ai` for each `i`, with covering rules switched off (depth 1, so the cost stays bounded). A trial that produces a clash involving `x` refutes `Ai`. If all but one are refuted, infer `x a Aj` (`cov-one`). If all are refuted, report an inconsistency (`cov-none`). The chain node keeps each refutation as a sub-chain whose root names `cov-refute` and records the assumption as an attribute. All leaves stay stated triples (AC-8).
- **Hypotheses** (for `check_statement`): a part is a list of triples; subjects or objects may be fresh individuals `_:x`. Per part: **True** if every triple without a fresh individual is in the closure of the ontology, or, for parts with fresh individuals, if the hypothesis is consistent *and* its claimed types/values all follow from the rest of it. **False** if the closure of ontology + hypothesis contains a clash that involves a hypothesis triple (chain shows it, hypothesis leaves labelled `hypothesis`). Otherwise **Unknown**, which includes every case where a fact is merely missing (open world). Overall verdict: all True → True, all False → False, all Unknown → Unknown, else **Partly**.
- Worked example, AC-10: "a PlatformResource can be promoted directly from DEV to PRD" becomes `_:s a :PromotionStep ; :fromEnvironment :DEV ; :toEnvironment :PRD ; :promotes _:r . _:r a :PlatformResource`. The trial `_:s a :LAB_to_DEV` derives `:fromEnvironment :LAB` (`cax-sco`, `cls-hv1`), then `:LAB owl:sameAs :DEV` (`prp-fp`), which clashes with `AllDifferent` (`eq-diff2`). `DEV_to_ACC` is refuted through `:toEnvironment` (`ACC` vs `PRD`) and `ACC_to_PRD` through `:fromEnvironment`. So `cov-none` gives an inconsistency involving a hypothesis triple, and the verdict is **False**, with the chain.

### Citation and term notation (shared by tools, prompt and verifier)

- IRIs as prefixed names with the file's own prefixes (`:Dataset`, `rdfs:subClassOf`); otherwise `<full-iri>`. Literals as `"text"@en` or `"1"^^xsd:nonNegativeInteger`.
- Blank-node class expressions in Manchester style, in parentheses: `(:fromEnvironment value :LAB)`, `(:hasStep some :LAB_to_DEV)`, `(:requiresApproval only :Approval1)`, `(:promotes exactly 1 :PlatformResource)`, `(:LAB_to_DEV or :DEV_to_ACC or :ACC_to_PRD)`. They are cited through their owning named element (`[[:LAB_to_DEV rdfs:subClassOf (:fromEnvironment value :LAB)]]`), as the spec's blank-node edge case asks.
- One module (`ontology-graph/notation.ts`) renders and parses this notation, so the tools and the verifier cannot drift apart. A label used in place of an IRI does not resolve, so the citation shows as unverified (spec edge case).

## Alternatives considered

- **EYE-JS (`eyereasoner`) or N3.js's reasoner** instead of our own: EYE gives proofs, but in N3 proof format via a large WASM Prolog, and OWL RL would still need writing as N3 rules. N3.js records no provenance and detects no clashes. Rejected (Q23, domain-ai-expert/ADR-1001).
- **A JVM DL reasoner (HermiT/Pellet)**: complete, but a second runtime, and its justifications are expensive. Rejected at spec stage (Q10, Q19).
- **Claude judges verdicts from the evidence**: simpler, but unchecked and prone to closed-world mistakes. Rejected (Q25, domain-ai-expert/ADR-1003).
- **Put the whole ontology in the system prompt (no search tools)**: fine for 18 KB with a 1M context and good with caching, but it does not scale, gives the model no inferred triples or chains, and the spec asks for a visible tool loop (FR-6). Kept as a possible later optimisation, not v1.
- **Citations by opaque evidence IDs (`[t42]`) returned by the tools**: shorter, but it hides the claim from a reader of the raw text, ties verification to what the tools happened to return, and makes the eval depend on session state. Rejected (domain-ai-expert/ADR-1002).
- **A final `submit_answer` tool with structured claims**: verifiable, but the answer could not stream as prose (FR-17), and Opus 5.5 cannot be forced to call a tool (`tool_choice: any` returns 400). Rejected.
- **SDK Tool Runner (`client.beta.messages.toolRunner`)** instead of a manual loop: less code, but we need per-iteration control for the cap, the UI events and the final no-tools request. Rejected.
- **Managed Agents**: the tools must run locally against the in-memory reasoner, and the user wants a local tool (Q2, Q4). The Messages API with our own loop fits.
- **Browser does the work (as in the diagram editor)**: would put the API key in the browser. Rejected (domain-ai-expert/ADR-1004).
- **Register `data/ontology-*` as a dataset**: no app owns and writes it. Rejected (Q24, root ADR-1021).
- **Share the Turtle reader with `ontology-diagram-editor` through a library**: both use N3.js, but the editor's reader builds a drawable graph and this one an indexed store with reasoning, so the shared part would be about 30 lines. ADR-0015 asks for real shared code. Revisit if a third app needs it (noted in ADR-1021).

## Components and files

All paths are under `apps/domain-ai-expert/`. Each component has one public entry point `index.ts`. The boundaries are in [components.json](../../architecture/components.json), the diagram in [architecture.md](../../architecture/architecture.md).

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/graph/` (**ontology-graph**) | new | Reads Turtle text into an indexed, read-only triple store with each element's labels, status, level and source lines, renders and parses terms in the citation notation, or returns a parse error with its line (FR-2, FR-12). |
| `src/reasoner/` (**reasoner**) | new | Computes the closure of a triple store under the named RDFS, OWL 2 RL-subset and covering-axiom rules with one derivation per inferred triple, the inconsistencies, and the verdict of hypothesis triples (FR-3, FR-8, FR-11, FR-18). |
| `src/tools/` (**evidence-tools**) | new | Defines the model's tools and answers their calls (search, describe, neighbours, check_statement) over the reasoned ontology, filtered by status and teacher level (FR-4, FR-5, FR-11, FR-12, FR-14, FR-15). |
| `src/citations/` (**citations**) | new | Extracts the triple citations and the not-covered marker from an answer, verifies each citation against the stated and inferred triples and attaches its chain and labels (FR-7–FR-10). |
| `src/model/` (**model-client**) | new | Sends one streaming Messages API request to Claude and yields its events and final message, or replays a recorded exchange in tests (FR-6, FR-17). |
| `src/agent/` (**expert-agent**) | new | Runs one conversation turn as a bounded tool loop over the model client, keeps the turn history and emits stream events with usage and estimated cost (FR-6, FR-10, FR-13, FR-17). |
| `src/session/` (**session**) | new | Holds the loaded ontology with its reasoning result, the conversation and the teacher level, and turns chat, element and export requests into results (FR-13, FR-14, FR-16, FR-18, FR-20). |
| `src/api/` (**api-contract**) | new | Defines the HTTP routes, request bodies and stream event types shared by the server and the browser. |
| `src/server/` (**server**) | new | Parses the command line and environment, and serves the UI, the file picker and the session's API on 127.0.0.1 only, streaming chat replies as Server-Sent Events (FR-1, FR-2, NFR privacy). |
| `src/ui/` (**chat-ui**) | new | Shows the file picker, load errors and inconsistency notices, the chat with tool calls, citation chips, chains, verdict tables and usage, the element side panel, the level selector and the export (FR-1, FR-7, FR-8, FR-11, FR-14, FR-16–FR-18, FR-20). |
| `src/eval/` (**golden-eval**) | new | Runs the golden set through a session against a real or replayed model client and scores each item (FR-19). |
| `eval/golden.yaml` | new | About 20 golden items: id, kind (question, statement, consultation, out-of-scope, teacher), input, level, expected verdicts per part, required IRIs, forbidden citations. |
| `test/fixtures/acme-v2.owl.ttl` | new | Committed copy of `data/ontology-acme-analytical-platform/acme-analytical-platform-v2.owl.ttl` (golden set, timing, snapshots). |
| `test/fixtures/rules/*.ttl` + `*.expected.json` | new | One small fixture per reasoner rule with the exact expected inferred triples, rule and premises (AC-3). |
| `test/fixtures/{status,levels,inconsistent,syntax-error,no-annotations}.ttl` | new | Fixtures for AC-2, AC-11, AC-13, AC-17. |
| `test/fixtures/recordings/*.json` | new | Recorded or hand-written model exchanges for the replay client (AC-6, AC-7, AC-9, AC-12, AC-16). |
| `test/unit/<component>/*.test.ts`, `test/e2e/*.spec.ts` | new | Vitest unit and component tests per component; Playwright e2e against the real server with the replay client. |
| `package.json`, `tsconfig*.json`, `vite.config.ts`, `playwright.config.ts` | new | Workspace member: build, test, run, eval scripts. |
| `.env.example`, `README.md`, `CLAUDE.md` | changed | App variables; how to run; the app's commands and rules. |

Runtime dependencies (pinned in T2): `@anthropic-ai/sdk` (MIT), `n3` (MIT), `preact` (MIT), `zod` (MIT), `yaml` (ISC; golden set). Dev: `vite`, `vitest`, `@testing-library/preact`, `jsdom`, `@playwright/test`, `@types/n3`, `@types/node`: the versions already in the root lockfile.

## Data and interfaces

### Command line and environment
```
tools/env/with-env.sh domain-ai-expert -- npm start -w apps/domain-ai-expert -- [<file.ttl>] [--root <dir>]
tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- [--only <id,...>] [--record <dir>]
```
- `--root`: start folder of the picker and sandbox. Default: `SHARED_DATA_DIR` resolved against the repo root. A `<file.ttl>` outside the root is refused (exit 64).
- Base variables used: `ANTHROPIC_API_KEY` (only read by the SDK client constructor, never logged or sent to the browser; if missing, the app still starts and each chat turn shows a clear error), `CLAUDE_MODEL`, `SHARED_DATA_DIR`, `LOG_LEVEL`.
- App variables (`apps/domain-ai-expert/.env.example`, all optional):

| Key | Default | Purpose |
|-----|---------|---------|
| `DOMAIN_EXPERT_PORT` | `5179` | Port on 127.0.0.1; `0` = any free port |
| `DOMAIN_EXPERT_OPEN_BROWSER` | `true` | Open the printed URL at start-up |
| `DOMAIN_EXPERT_MAX_TOOL_CALLS` | `10` | Tool-call cap per answer (FR-6) |
| `DOMAIN_EXPERT_MAX_FILE_BYTES` | `2000000` | Larger `.ttl` files are refused with a message (spec edge case; about 100× ACME v2) |
| `DOMAIN_EXPERT_EFFORT` | `medium` | `output_config.effort` (`low`…`max`); medium is Opus 5.5's default |
| `DOMAIN_EXPERT_FALLBACKS` | `default` | `default` sends `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`) so a refusal is retried server-side; `off` leaves it out |
| `DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK`, `DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK` | from the built-in table | Override the price for the cost estimate |

**Price table** (`agent/pricing.ts`, USD per MTok, input / output; cache write ×1.25 input, cache read at the model's cache-read price): `claude-opus-5-5` 4 / 20 (cache read 0.20), `claude-sonnet-5-5` 2 / 10 (0.10), `claude-haiku-5-5` 0.10 / 0.50, `claude-fable-5-2` 8 / 40 (0.20). Source: the Claude API model table cached 2026-11-03. Unknown model without overrides → cost shown as "n/a".

### Claude request (model-client)
`client.messages.stream({ model, max_tokens: 64000, thinking: {type:"adaptive"}, output_config: {effort}, cache_control: {type:"ephemeral"}, system, tools, messages })` + `.finalMessage()`, with `fallbacks` on the beta endpoint when enabled. `tool_choice` stays `auto`: Opus 5.5 rejects forced tool use. Tools are `strict: true` with `additionalProperties: false` and **no** `eager_input_streaming`, because their inputs are tiny. Their inputs are still validated with zod before running. The assistant's full `content` (thinking blocks included) is appended to the history unchanged, and all `tool_result` blocks of one step go back in a single user message. `stop_reason` is checked before tools run: `refusal` and `max_tokens` end the turn with a clear error event. SDK errors are caught most-specific-first (`AuthenticationError`, `RateLimitError`, `APIError`, `APIConnectionError`). They become an `error` event, and the conversation and the loaded ontology stay intact (spec edge case).

The model-client port: `interface ModelClient { stream(req): AsyncIterable<ModelEvent>; }` with `ModelEvent = text_delta | final(message, usage)`. `AnthropicModelClient` is the SDK adapter. `ReplayModelClient` reads `test/fixtures/recordings/*.json`, and `RecordingModelClient` writes them (`eval --record`).

### HTTP API (api-contract)
| Route | Purpose |
|-------|---------|
| `GET /api/files` | `.ttl` files under the root (picker, AC-1) |
| `POST /api/session {path}` | Load: `{ok, summary, inconsistencies[], ignoredImports[]}` or `{error, line}` (AC-2, AC-17) |
| `POST /api/chat {message, level, showTechnical}` | SSE stream of `tool_call`, `text_delta`, `answer`, `usage`, `error` |
| `POST /api/conversation/new` | Clear the conversation (FR-13) |
| `GET /api/element?iri=` | Stated and inferred triples with chains, for the side panel (FR-16) |
| `GET /api/export` | Markdown of the conversation, downloaded by the browser (FR-20) |

Every route checks the `Host` header (`127.0.0.1:<port>` or `localhost:<port>`), as the diagram editor does. Logs go through a logger that redacts the API key value.

### Answer contract (system prompt)
Answer only from tool results. Cite each claim inline with `[[s p o]]` in the tools' notation, marking nothing yourself (the app marks stated/inferred). For statements: call `check_statement` with one part per atomic claim, then explain its verdicts without overriding them. For teaching: stay at the given level. If evidence is missing: say so, list the searches, end with `[[not-covered: …]]`. Level and "show technical" changes reach the model as a mid-conversation system message, so the cached prefix stays intact.

### Golden item (eval/golden.yaml)
```yaml
- id: S5-dev-to-prd
  kind: statement
  input: "A PlatformResource can be promoted directly from DEV to PRD."
  level: 4
  expect: { overall: False, parts: [False] }
  requiredIris: [":PromotionStep", ":fromEnvironment", ":DEV", ":PRD"]
```
Statement items may also carry `reference`: one hand-written hypothesis (`given`, `claim`) per part, which `test/unit/eval/golden-schema.test.ts` runs through `check_statement` to confirm the expected verdicts (clarified at `/implement`, T24).

Pass rule per item: no unverified citation; any answer other than out-of-scope cites evidence; every `requiredIri` appears in a verified citation or chain; verdicts equal the expected ones (taken from the `check_statement` results, not the prose); out-of-scope items need the not-covered marker, zero citations and at least one search. The command prints one line per item and the overall rate, exits 0 at ≥ 90 %, 1 below it, and 2 without `ANTHROPIC_API_KEY`. A full run costs roughly 20 × a few cents with Opus 5.5.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: app `domain-ai-expert` (scaffolded with `tools/monorepo/new.sh` during this plan, Q22). No libraries, no datasets.
  - new `reads` / `writes` / `mayDependOn` edges: none. The ontology is a user-chosen local input, not a dataset (Q24).
  - dataset contract changes: none.
  - base environment variables added or changed: none (uses `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `SHARED_DATA_DIR`, `LOG_LEVEL`).
- **App level** (`apps/domain-ai-expert/docs/architecture/components.json` and `architecture.md`, written with this plan):
- **Components added/changed:** ontology-graph, reasoner, evidence-tools, citations, model-client, expert-agent, session, api-contract, server, chat-ui, golden-eval.
- **New dependencies between components:** reasoner → ontology-graph; evidence-tools → reasoner, ontology-graph; citations → reasoner, ontology-graph; expert-agent → model-client, evidence-tools, citations, api-contract; session → expert-agent, evidence-tools, citations, reasoner, ontology-graph, api-contract; server → session, model-client, api-contract; chat-ui → api-contract; golden-eval → session, model-client, api-contract. Acyclic; stable components (graph, reasoner, api-contract) have no outgoing app dependencies.
- **ADRs:** root [ADR-1021](../../../../../docs/architecture/adr/1021-add-domain-ai-expert-app.md) (new app, ontology as user-chosen input, first app calling the Claude API); [domain-ai-expert/ADR-1001](../../architecture/adr/1001-own-rule-reasoner-with-provenance.md) (own rule reasoner), [ADR-1002](../../architecture/adr/1002-inline-triple-citations-verified-on-the-server.md) (inline triple citations verified on the server), [ADR-1003](../../architecture/adr/1003-verdicts-decided-by-the-reasoner.md) (verdicts decided by the reasoner), [ADR-1004](../../architecture/adr/1004-server-side-session-thin-chat-view.md) (server-side session, thin chat view, model behind a port).
- **App environment variables:** the `DOMAIN_EXPERT_*` keys above, in `apps/domain-ai-expert/.env.example`.
- **New languages:** none (js-ts is registered, ADR-1019).

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1  | `test/e2e/start.spec.ts` (with a path → chat; without → picker lists the `.ttl` files); `test/unit/server/loopback.test.ts` (server address is 127.0.0.1; connection on a non-loopback interface address is refused, skipped if the machine has none; wrong `Host` → 403) |
| AC-2  | `test/unit/graph/parse-error.test.ts` (error + line); `test/e2e/load-error.spec.ts` (UI shows error, no chat); `test/unit/server/read-only.test.ts` (bytes and mtime unchanged after load + chat + export) |
| AC-3  | `test/unit/reasoner/rules.test.ts`: one case per entry of `RULES`, from `test/fixtures/rules/<rule>.ttl` vs `<rule>.expected.json` (triples, rule, premises); `test/unit/reasoner/covering.test.ts` (cov-one types the remaining member; cov-none reports an inconsistency) |
| AC-4  | `test/unit/tools/search.test.ts` on the ACME fixture (definition-only term, mixed-case label, local name; exact label ranks first) |
| AC-5  | `test/unit/tools/describe.test.ts`: `describe(:PlatformResource)` and `describe(:LAB_to_DEV)` vs `__snapshots__` |
| AC-6  | `test/unit/agent/tool-cap.test.ts`: replay client that always asks for a tool → stops at the cap, "cap reached" in the answer, every tool call emitted with its input; `test/unit/ui/tool-calls.test.tsx` lists them |
| AC-7  | `test/unit/citations/verify.test.ts` with `recordings/three-citations.json` (stated / inferred / unverified + flag); `test/unit/ui/citation-chips.test.tsx` shows the marks and the flag |
| AC-8  | `test/unit/reasoner/chains.test.ts`: for **every** inferred triple of the ACME closure and of each rule fixture, every leaf is a stated triple and every inner node names a rule in `RULES` |
| AC-9  | Golden items `O1`, `O2` (out-of-scope) in `npm run eval`; deterministic: `test/unit/agent/not-covered.test.ts` with a recording (marker parsed, zero citations, searches listed) |
| AC-10 | `test/unit/reasoner/verdicts.test.ts`: hand-written hypothesis triples for True, False by disjointness, False by cardinality, Unknown (missing fact, never False), Partly, and DEV→PRD = False via `cov-none` with its chain; plus golden statement items `S1`–`S6` in `npm run eval` |
| AC-11 | `test/unit/tools/status.test.ts` (`status.ttl`: EXCLUDED never returned and never a premise; DRAFT labelled unconfirmed; `no-annotations.ttl`: no unconfirmed label) |
| AC-12 | `test/unit/agent/history.test.ts`: the replay client records requests; the follow-up request contains turn 1; after `newConversation()` it does not |
| AC-13 | `test/unit/tools/levels.test.ts` (`levels.ttl`, level 1: no element above level 1 in any tool result, chains left out, a user-named element let through) |
| AC-14 | Golden consultation items `C1`–`C3` (next step, alternative, limitation) with `requiredIris`, in `npm run eval`; the recorded live run of 2026-12-03 replays in `test/unit/eval/golden-replay.test.ts` (clarified at `/review-spec`) |
| AC-15 | `test/unit/ui/side-panel.test.tsx` (click IRI chip → panel lists stated and inferred triples) |
| AC-16 | `test/unit/ui/streaming.test.tsx` (fake SSE: text grows incrementally; tokens, cost, time at the end); `test/unit/agent/usage.test.ts` (cost from the price table) |
| AC-17 | `test/unit/reasoner/inconsistency.test.ts` (`inconsistent.ttl`: clash with chain); `test/e2e/inconsistency.spec.ts` (notice shown on load) |
| AC-18 | `tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert` (per-item lines, rate ≥ 90 %, run by hand before review); `test/unit/eval/no-key.test.ts` (no key → exit 2 with message); `test/unit/eval/score.test.ts` (pass rules on recorded runs); `test/unit/eval/golden-replay.test.ts` replays the committed recordings of the live run (`test/fixtures/recordings/golden/`) and requires ≥ 90 % (clarified at `/review-spec`) |
| AC-19 | `test/unit/session/export.test.ts` (Markdown has every question, answer, citation and chain) |
| AC-20 | `test/unit/perf/timing.test.ts` (ACME fixture: parse + reason < 2 s; each tool call < 200 ms) |
| AC-21 | `test/unit/server/no-key-leak.test.ts`: dummy key `sk-ant-test-LEAKCHECK`, drive every route with the replay client and a forced SDK error; no response body, header or captured log line contains it |

## Risks and mitigations
- **The model cites in a slightly different form** (label, missing prefix, different restriction spelling), so too many citations are unverified → the tools return exactly the notation to copy; the prompt has examples; the verifier normalises whitespace and the order of union members; the golden set measures it. The notation, not the verifier, is the thing to adjust.
- **Covering-axiom trials are expensive on large files** → trials run only for individuals typed with a covered class, at depth 1, and on demand in `check_statement`; the file size limit; the timing test.
- **Status/level semantics differ in other ontologies** → the annotation IRIs are found by local name (`status`, `level`) in the file's default namespace; a file without them treats everything as confirmed and level 1 (FR-12, FR-14).
- **The golden pass rate depends on the live model** → the eval reports per item; `--record` keeps runs so failures can be replayed in tests; the threshold is checked by hand before `/review-spec`, not in CI (it needs the key and costs money).
- **Prompt injection through ontology text** (comments are user-authored but still text) → tool results go back as `tool_result` blocks, never as system text; the model has no tools that write or reach the network.
- **Opus 5.5 API specifics** (no forced tool use, thinking always on, preserved thinking) → the request shape above follows them; history is append-only, so preserved thinking stays valid.

## Out of scope for this plan
- Manuals as sources, vector search, full OWL 2 DL, several files per session, `owl:imports` (listed as ignored), persistence between restarts, hosting and auth (spec non-goals).
- Running the golden eval in CI.
- A shared Turtle library with `ontology-diagram-editor` (revisit when a third app needs it).
