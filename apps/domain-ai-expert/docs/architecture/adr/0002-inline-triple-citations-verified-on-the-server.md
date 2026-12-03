# ADR-0002: Cite evidence as inline triples that the server verifies

- **Status:** accepted
- **Scope:** app `domain-ai-expert`
- **Date:** 2026-12-03
- **Related:** spec [0008](../../specs/0008-domain-ai-expert/spec.md), plan [0008](../../specs/0008-domain-ai-expert/plan.md), idea [0008](../../../../../docs/ideas/0008-domain-ai-expert.md) (Q5, Q16)

## Context
Every factual claim must cite triples marked stated or inferred, and a citation that matches nothing must show as unverified before the answer is shown (FR-7, FR-9). Answers must still stream as prose (FR-17). Opus 5.5 rejects forced tool use, so a "final answer" tool cannot be guaranteed.

## Decision
We will have the model cite inline as `[[subject predicate object]]` in one notation shared by the tools and the verifier: prefixed names, `"literals"`, and Manchester-style blank-node class expressions such as `(:fromEnvironment value :LAB)`. A missing-evidence answer ends with `[[not-covered: …]]`. When the answer is complete, the server parses the markers and matches each against the stated graph, then the closure. It marks the citation stated, inferred (with chain) or unverified, and flags the answer when anything is unverified or uncited. One module renders and parses the notation.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Opaque evidence IDs from tool results (`[t42]`) | Short; easy to resolve | Raw text hides the claim; verification tied to session state | Less transparent, weaker eval |
| Structured `submit_answer` tool | Fully structured | Breaks prose streaming; cannot be forced on Opus 5.5 | Conflicts with FR-17 |
| API document citations | Built in | Cite character ranges of documents, not triples or inferences | Wrong granularity |

## Consequences
- **Positive:** citations are readable in raw text and exports; verification is independent of what the tools returned; the golden eval can score from text.
- **Negative / trade-offs:** small spelling differences make a citation unverified, so the notation and the prompt need care (measured by the golden set).
- **Follow-up:** `citations` component; notation module in `ontology-graph`.
