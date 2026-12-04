# ADR-1004: Keep the session and the model calls on the server; the browser is a thin chat view

- **Status:** accepted
- **Scope:** app `domain-ai-expert`
- **Date:** 2026-12-03
- **Related:** spec [0008](../../specs/0008-domain-ai-expert/spec.md), plan [0008](../../specs/0008-domain-ai-expert/plan.md), idea [0008](../../../../../docs/ideas/0008-domain-ai-expert.md) (Q4, Q15), ontology-diagram-editor/ADR-1001 (the opposite choice, for a different reason)

## Context
The API key must never reach the browser (privacy NFR, AC-21). The tool loop needs the parsed ontology and the reasoner at every step. Deterministic tests must never call the live API.

## Decision
We will keep the loaded ontology, its reasoning result, the conversation and the tool loop on the local Node server (`session`, `expert-agent`). Replies stream to the browser as Server-Sent Events. The browser renders and fetches element details, and never parses Turtle. Claude is reached through a `ModelClient` port (`model-client`) with an SDK adapter, a replay client for tests and a recording client for the eval.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Browser does the work, server proxies the API | Same split as the diagram editor | Ontology and reasoner duplicated or shipped per step; proxy must still own the loop to keep the key safe | No gain |
| SDK called directly from agent code | Less code | Tests would need network mocking | Port keeps tests deterministic |

## Consequences
- **Positive:** key stays server-side; one place owns the loop; tests replay recorded exchanges.
- **Negative / trade-offs:** in-memory state is lost on restart (accepted, Q15); one user per server.
- **Follow-up:** `session`, `server`, `model-client` components.
