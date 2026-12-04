# ADR-1021: Add the domain-ai-expert app

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-03
- **Related:** idea [0008](../../ideas/0008-domain-ai-expert.md) (Q1, Q22, Q24), spec [0008](../../../apps/domain-ai-expert/docs/specs/0008-domain-ai-expert/spec.md), ADR-0010, ADR-0012, ADR-0013, ADR-0015, ADR-1018

## Context
Idea 0008 asks for a domain expert that answers questions, judges statements, advises and teaches from an OWL ontology, with evidence. It is a separate workflow from drawing ontologies, with its own UI. It is also the first app in the repo to call the Claude API, which the base environment has provided since ADR-0012 (`ANTHROPIC_API_KEY`, `CLAUDE_MODEL`). We had to decide whether this is a new app, whether the ontology files under `data/` become a shared dataset, and whether Turtle handling should move into a library shared with `ontology-diagram-editor`.

## Decision
We will add the app `domain-ai-expert` under `apps/domain-ai-expert/`, with `mayDependOn: []`, `reads: []` and `writes: []`. Like `ontology-diagram-editor` (ADR-1018), it opens one `.ttl` the user picks (default start folder `SHARED_DATA_DIR`) as a **user-chosen local input**, not as a dataset. It never writes it. It calls the Claude API with the official `@anthropic-ai/sdk`, using the existing base variables and no new base variable. Its app-only variables live in `apps/domain-ai-expert/.env.example`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Register `data/ontology-acme-analytical-platform` as a dataset with a contract and a `reads` edge | Fits ADR-0013 literally | No app owns or writes it; the user may open any `.ttl` | Not a dataset relationship (Q24) |
| A `libs/` Turtle library shared with ontology-diagram-editor | One parser setup | The two readers build different models; the shared part is about 30 lines of N3.js setup | ADR-0015: a library needs real shared code; revisit when a third app needs Turtle |
| Add the expert as a mode of ontology-diagram-editor | One app to run | Different users' workflow, server-side reasoning and an API key in an app that today makes no network calls | Different responsibility; loose coupling (ADR-0010) |

## Consequences
- **Positive:** no cross-app coupling; the system map gains one node and no edges.
- **Negative / trade-offs:** two apps parse Turtle independently; ontology content is sent to the Anthropic API when the expert is used (spec 0008 privacy NFR).
- **Follow-up:** root `components.json` entry and system map (done by `tools/monorepo/new.sh`); app ADRs domain-ai-expert/ADR-1001–1004; app `.env.example`.
