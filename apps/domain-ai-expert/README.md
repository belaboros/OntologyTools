# domain-ai-expert

Answers questions about one local OWL Turtle ontology in a browser chat, citing stated and inferred triples with their reasoning chains.

| | |
|---|---|
| **Kind** | application in the monorepo ([system architecture](../../docs/architecture/architecture.md)) |
| **Instructions for Claude** | [CLAUDE.md](CLAUDE.md) (adds to the root [CLAUDE.md](../../CLAUDE.md)) |
| **Architecture** | [docs/architecture/architecture.md](docs/architecture/architecture.md) · [ADRs](docs/architecture/adr/README.md) |
| **Specs** | [docs/specs/](docs/specs/README.md) (specs that concern this app only) |
| **Environment** | [.env.example](.env.example), layered over the root [.env.example](../../.env.example) |

## Run

Needs Node.js 22.18 or later and `ANTHROPIC_API_KEY` in the root `.env` (copy the root `.env.example`). Every command runs from the repo root.

```bash
npm install
tools/env/with-env.sh domain-ai-expert --check
tools/env/with-env.sh domain-ai-expert -- npm start -w apps/domain-ai-expert -- [<file.ttl>] [--root <dir>]
```

`./11_run_DomainAiExpert.sh no-live-reload [<file.ttl>] [--root <dir>]` does the same. Without `no-live-reload` it starts with live reload, for working on the code: a saved change shows at once, on port 5174 or the next free one. A change of the server code ends the open chats.

`npm start` builds the browser UI, starts a server on `http://127.0.0.1:5179/` (only on this machine) and opens it. Started with a `.ttl` file, the chat for that file opens at once. Without one, the page lists the `.ttl` files under the start folder: `--root`, or else `SHARED_DATA_DIR` (the repo's `data/`). The file is read once and never written. The API key stays on the server and is never logged or sent to the browser.

In the chat you can:

- ask a question, or give a statement to check (True, False, Unknown or Partly, decided by the reasoner);
- see each cited triple marked **stated**, **inferred** (click to see the reasoning chain) or **unverified**;
- click an element in a citation to see all its triples in the side panel;
- choose a teacher level 1–3 and "show technical", start a new conversation, and export the conversation as Markdown.

App settings (port, tool-call cap, effort, prices) are in [.env.example](.env.example).

## Test

```bash
npm test -w apps/domain-ai-expert        # unit and component tests; never call Claude
npm run e2e -w apps/domain-ai-expert     # Playwright against the real server with recorded model replies
npm run lint -w apps/domain-ai-expert    # types, ESLint (complexity), component boundaries
```

## Golden evaluation (live API, costs money)

```bash
tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- [--only S5,C1] [--record <dir>]
```

Runs the about 20 items in [eval/golden.yaml](eval/golden.yaml) (questions, statements, consultation, out-of-scope, teacher levels) against the committed ACME fixture, prints one line per item and the pass rate, and exits 0 at ≥ 90 %, 1 below it, 2 without `ANTHROPIC_API_KEY`. `--record <dir>` saves each item's model exchange as a recording that the replay client can play back in tests. A full run costs roughly 20 × a few US cents with Claude Opus 5.5.

Options (spec 0010): `--golden <file>` runs another golden file and `--ontology <file>` loads another ontology. Relative paths resolve against the directory where `npm run` started. `--pass-rate <percent>` sets the pass rule (default 90). Without these options the run is as described above. `--offline` checks a golden set without Claude and without a key. It checks that every `requiredIris` and `forbiddenCitations` entry exists in the ontology, and that each `reference` gives its expected verdict with the reasoner. It exits 0 when every item passes and 1 otherwise. The UAT sets of the ACME ontology use these options; see [data/ontology-acme-analytical-platform-v4.0/UAT/](../../data/ontology-acme-analytical-platform-v4.0/UAT/README.md), and `scripts/20_run_all_UAT.sh`, which runs them for every ontology directory.
