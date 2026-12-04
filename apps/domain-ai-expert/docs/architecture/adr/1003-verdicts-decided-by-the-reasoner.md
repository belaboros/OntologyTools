# ADR-1003: Let the reasoner decide statement verdicts

- **Status:** accepted
- **Scope:** app `domain-ai-expert`
- **Date:** 2026-12-03
- **Related:** spec [0008](../../specs/0008-domain-ai-expert/spec.md), plan [0008](../../specs/0008-domain-ai-expert/plan.md), idea [0008](../../../../../docs/ideas/0008-domain-ai-expert.md) (Q12, Q20, Q25)

## Context
Statement checking gives each atomic part True, False or Unknown and an overall verdict that may be Partly. False only on contradiction, never because a fact is missing (FR-11, open world). A verdict stated by the model would be unchecked.

## Decision
We will offer a `check_statement` tool: the model splits the statement into parts and writes each as triples (fresh individuals `_:x` allowed). The reasoner (ADR-1001) decides each part. It is **True** if entailed, **False** if the ontology plus the hypothesis contains a clash involving a hypothesis triple (chain included), and **Unknown** otherwise. The tool computes the overall verdict. The UI shows the tool's verdict table, and the model only explains it. The golden eval scores verdicts from the tool results.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| The model judges from cited evidence | Simple | Unchecked; closed-world slips | Q25 |
| Model judges, app re-checks citations only | Some checking | A wrong verdict with true citations passes | Verdict is the claim that matters |

## Consequences
- **Positive:** verdicts are deterministic and unit-testable without the API (AC-10).
- **Negative / trade-offs:** turning prose into triples is the model's job and can be wrong; the UI shows the triples checked so the user can see it. RL incompleteness yields Unknown where DL might decide.
- **Follow-up:** hypothesis mode in `reasoner`; `check_statement` in `evidence-tools`.
