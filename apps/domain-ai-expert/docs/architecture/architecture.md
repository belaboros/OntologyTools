# domain-ai-expert · Architecture

- **Last updated:** 2026-12-03
- **Reflects:** the code built from [plan 0008](../specs/0008-domain-ai-expert/plan.md) (tasks T1–T26; [ADR-0001](adr/0001-own-rule-reasoner-with-provenance.md)–[ADR-0004](adr/0004-server-side-session-thin-chat-view.md), root [ADR-0021](../../../../docs/architecture/adr/0021-add-domain-ai-expert-app.md)) and [plan 0009](../specs/0009-readable-answers-and-reasoning-detail/plan.md) (readable answers, detail levels, three-column view; [ADR-0005](adr/0005-markdown-rendered-from-a-syntax-tree.md))
- **Part of:** the system described in the [root architecture](../../../../docs/architecture/architecture.md)
- **Decisions:** [app ADRs](adr/README.md) · [root ADRs](../../../../docs/architecture/adr/README.md) · **Metrics:** [latest](metrics/latest.md)

> This document describes the inside of the domain-ai-expert app as it is *now*. What the app reads and writes, and which libraries it uses, is declared at system level in the root [components.json](../../../../docs/architecture/components.json) and shown in the root architecture's system map; don't repeat it here, link to it. Components inside the app come from this folder's [components.json](components.json); the diagrams here must match it.

## 1. Purpose and scope

Answers questions about one local OWL Turtle ontology in a browser chat, citing stated and inferred triples with their reasoning chains.

The browser shows a loaded session in three columns filling the window: options on the left (file summary, session controls, teacher level, show technical, citation detail level, legend), the conversation in the middle, and the details of a clicked element on the right. Answers render as Markdown, built from a syntax tree and never as HTML ([ADR-0005](adr/0005-markdown-rendered-from-a-syntax-tree.md)); each citation shows at the chosen detail level (a coloured marker, the triple on one line, or the full triple with its status, badges and chain), and a turn's tool calls fold into a grey steps chip. View settings stay in the browser's localStorage ([spec 0009](../specs/0009-readable-answers-and-reasoning-detail/spec.md)).

It does not use manuals or vector search, do full OWL 2 DL reasoning, open several files per session, follow `owl:imports`, keep conversations between restarts, write the ontology, or answer from general knowledge ([spec 0008](../specs/0008-domain-ai-expert/spec.md) non-goals).

## 2. Context

Who uses this app, and which shared datasets, libraries and external systems it touches.

```mermaid
flowchart LR
    user(["👤 Ontology author"])
    browser["Browser chat view<br/><i>Preact</i>"]
    server["<b>domain-ai-expert</b> server<br/><i>Node, 127.0.0.1 only; reasoner + tool loop</i>"]
    file[("One .ttl under the start folder<br/><i>default SHARED_DATA_DIR; read only</i>")]
    claude(["Claude API<br/><i>Anthropic Messages API</i>"])
    user -- "asks, checks statements" --> browser
    browser -- "HTTP + SSE on localhost" --> server
    server -- "reads once at load" --> file
    server -- "streaming requests with tools (HTTPS)" --> claude
    classDef system fill:#1f6feb,color:#fff,stroke:#1f6feb
    class server,browser system
```

No shared datasets and no libraries ([root components.json](../../../../docs/architecture/components.json)). The ontology content and the questions go to the Anthropic API and nowhere else.

## 3. Components

An arrow `A --> B` means "A depends on B". No cycles. Each component's public entry point is `src/<folder>/index.ts`.

```mermaid
flowchart TB
    subgraph browser["Browser"]
        ui["chat-ui"]
        md["markdown-view"]
    end
    subgraph node["Node"]
        server["server"]
        evalc["golden-eval"]
        session["session"]
        agent["expert-agent"]
        model["model-client"]
        tools["evidence-tools"]
        cit["citations"]
        reasoner["reasoner"]
        graph["ontology-graph"]
    end
    api["api-contract"]
    ui --> api
    ui --> md
    server --> session & model & api
    evalc --> session & model & api & tools & reasoner & graph
    session --> agent & tools & cit & reasoner & graph & api
    agent --> model & tools & cit & api
    tools --> reasoner & graph
    cit --> reasoner & graph
    reasoner --> graph
```

| Component | Responsibility (one sentence) | May depend on | Code location |
|-----------|-------------------------------|---------------|---------------|
| ontology-graph | Reads Turtle text into an indexed, read-only triple store with each element's labels, status, level and source lines, renders and parses terms in the citation notation, or returns a parse error with its line. | — | `src/graph/` |
| reasoner | Computes the closure of a triple store under the named RDFS, OWL 2 RL-subset and covering-axiom rules with one derivation per inferred triple, the inconsistencies, and the verdict of hypothesis triples. | ontology-graph | `src/reasoner/` |
| evidence-tools | Defines the model's tools and answers their calls (search, describe, neighbours, check_statement) over the reasoned ontology, filtered by status and teacher level. | reasoner, ontology-graph | `src/tools/` |
| citations | Extracts the triple citations and the not-covered marker from an answer, verifies each citation against the stated and inferred triples and attaches its chain and labels. | reasoner, ontology-graph | `src/citations/` |
| model-client | Sends one streaming Messages API request to Claude and yields its events and final message, or replays a recorded exchange in tests. | — | `src/model/` |
| api-contract | Defines the HTTP routes, request bodies and stream event types shared by the server and the browser. | — | `src/api/` |
| expert-agent | Runs one conversation turn as a bounded tool loop over the model client, keeps the turn history and emits stream events with usage and estimated cost. | model-client, evidence-tools, citations, api-contract | `src/agent/` |
| session | Holds the loaded ontology with its reasoning result, the conversation and the teacher level, and turns chat, element and export requests into results. | expert-agent, evidence-tools, citations, reasoner, ontology-graph, api-contract | `src/session/` |
| server | Parses the command line and environment, and serves the UI, the file picker and the session's API on 127.0.0.1 only, streaming chat replies as Server-Sent Events. | session, model-client, api-contract | `src/server/` |
| markdown-view | Renders untrusted Markdown text as Preact elements, never as HTML, with a caller-drawn slot for each marked range. | — | `src/markdown/` |
| chat-ui | Shows the file picker and, for a loaded session, the three-column view of options, conversation and element details, keeping the view settings in the browser. | api-contract, markdown-view | `src/ui/` |
| golden-eval | Runs a golden set through a session against a real or replayed model client and scores each item, or checks its references with the reasoner alone (spec 0010). | session, model-client, api-contract, evidence-tools, reasoner, ontology-graph | `src/eval/` |

## 4. Coupling and modularity

<!-- coupling:begin (generated, do not edit) -->
```mermaid
flowchart LR
    ontology_graph["ontology-graph<br/>5·0·0"]
    reasoner["reasoner<br/>4·1·0.2"]
    evidence_tools["evidence-tools<br/>3·2·0.4"]
    citations["citations<br/>2·2·0.5"]
    model_client["model-client<br/>3·0·0"]
    api_contract["api-contract<br/>5·0·0"]
    expert_agent["expert-agent<br/>1·4·0.8"]
    session["session<br/>2·6·0.75"]
    server["server<br/>0·3·1"]
    markdown_view["markdown-view<br/>1·0·0"]
    chat_ui["chat-ui<br/>0·2·1"]
    golden_eval["golden-eval<br/>0·6·1"]
    expert_agent -->|3| model_client
    expert_agent -->|1| api_contract
    expert_agent -->|1| citations
    expert_agent -->|1| evidence_tools
    citations -->|2| ontology_graph
    citations -->|2| reasoner
    reasoner -->|11| ontology_graph
    evidence_tools -->|7| ontology_graph
    evidence_tools -->|3| reasoner
    golden_eval -->|2| api_contract
    golden_eval -->|2| model_client
    golden_eval -->|1| session
    session -->|2| api_contract
    session -->|1| expert_agent
    session -->|1| citations
    session -->|1| ontology_graph
    session -->|1| reasoner
    session -->|1| evidence_tools
    golden_eval -->|1| ontology_graph
    golden_eval -->|1| reasoner
    golden_eval -->|1| evidence_tools
    server -->|3| model_client
    server -->|1| api_contract
    server -->|1| session
    chat_ui -->|13| api_contract
    chat_ui -->|2| markdown_view
```

_Node label: name, then Ca·Ce·I. Edge label: number of references. Red: boundary violation or cycle._
<!-- coupling:end -->

## 5. Key runtime flows

### Asking a question (FR-6–FR-9, FR-17)

```mermaid
sequenceDiagram
    participant B as chat-ui
    participant S as server / session
    participant A as expert-agent
    participant M as model-client → Claude
    participant T as evidence-tools
    participant C as citations
    B->>S: POST /api/chat {message, level, showTechnical}
    S->>A: run turn (history, level note)
    loop until no tool_use or cap reached
        A->>M: stream(system, tools, messages)
        M-->>A: text deltas, tool_use blocks
        A-->>B: SSE tool_call / text_delta
        A->>T: run tools (search, describe, neighbours, check_statement)
        T-->>A: triples stated/inferred, verdicts
    end
    A->>C: verify [[s p o]] citations
    C-->>A: stated / inferred + chain / unverified, flags
    A-->>B: SSE answer, usage (tokens, cost, time)
```

### Showing an answer (spec 0009, FR-1–FR-9)
While the turn runs, the grey steps chip is open and lists each `tool_call` event; `text_delta`s are rendered as Markdown at most once per animation frame, with complete `[[…]]` markers as neutral pending chips and an unfinished one hidden. On the `answer` event, `chat-ui` replaces each citation's `[start, end)` range with a slot sentinel (`withSlots`), removes the not-covered marker, and hands the text to `markdown-view`, which parses it (mdast, CommonMark plus GFM tables) and renders the tree to Preact elements, calling back for each slot; the callback draws the citation chip at the global detail level. The steps chip folds. A change of the detail level re-renders only the chips (through `DetailContext`), not the Markdown. The export (`GET /api/export`) is built on the server from the session's transcript, now with each turn's steps, and does not depend on what the screen shows.

### Loading a file (FR-2, FR-3, FR-18)
`POST /api/session` → `ontology-graph` parses (or returns the error with its line) and drops EXCLUDED elements → `reasoner` computes the closure, the covering-axiom conclusions and the inconsistencies → the UI shows the three-column view, plus a banner above the chat with chains if there are inconsistencies. The view settings (detail level, teacher level, show technical, legend, panel widths and folded state) are read from localStorage key `domain-ai-expert.settings`; invalid fields take their defaults.

## 6. Configuration

| Variable | Defined in | Purpose |
|----------|------------|---------|
| `DOMAIN_EXPERT_PORT` | app `.env.example` | Port on 127.0.0.1 (default 5179) |
| `DOMAIN_EXPERT_OPEN_BROWSER` | app `.env.example` | Open the URL at start-up |
| `DOMAIN_EXPERT_MAX_TOOL_CALLS` | app `.env.example` | Tool-call cap per answer (default 10) |
| `DOMAIN_EXPERT_MAX_FILE_BYTES` | app `.env.example` | Largest `.ttl` accepted (default 2000000) |
| `DOMAIN_EXPERT_EFFORT` | app `.env.example` | Claude effort level (default medium) |
| `DOMAIN_EXPERT_FALLBACKS` | app `.env.example` | Server-side refusal fallback (`default` or `off`) |
| `DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK`, `DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK` | app `.env.example` | Override the price table of the cost estimate |
| `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `SHARED_DATA_DIR`, `LOG_LEVEL` | root `.env.example` | Base variables used as they are |
