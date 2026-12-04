# domain-ai-expert · Architecture Decision Records

Decisions that concern only the domain-ai-expert app. They are numbered on their own, from `1000` up (ADR-0020), and cited as `domain-ai-expert/ADR-NNNN`. Anything another app can see (shared datasets and contracts, shared code, base environment variables, repo tooling) is a [root ADR](../../../../../docs/architecture/adr/README.md) instead (ADR-0011).

Create one with `/adr --app domain-ai-expert <decision>`, from [the template](../../../../../docs/templates/adr.md).

| ADR | Decision | Status | Date |
|-----|----------|--------|------|
| [1001](1001-own-rule-reasoner-with-provenance.md) | Reason with our own forward-chaining rule engine that records provenance | accepted | 2026-12-03 |
| [1002](1002-inline-triple-citations-verified-on-the-server.md) | Cite evidence as inline triples that the server verifies | accepted | 2026-12-03 |
| [1003](1003-verdicts-decided-by-the-reasoner.md) | Let the reasoner decide statement verdicts | accepted | 2026-12-03 |
| [1004](1004-server-side-session-thin-chat-view.md) | Keep the session and the model calls on the server; the browser is a thin chat view | accepted | 2026-12-03 |
| [1005](1005-markdown-rendered-from-a-syntax-tree.md) | Render the model's Markdown from a syntax tree into Preact elements, never as HTML | accepted | 2026-12-03 |
