# ADR-0001: Reason with our own forward-chaining rule engine that records provenance

- **Status:** accepted
- **Scope:** app `domain-ai-expert`
- **Date:** 2026-12-03
- **Related:** spec [0008](../../specs/0008-domain-ai-expert/spec.md), plan [0008](../../specs/0008-domain-ai-expert/plan.md), idea [0008](../../../../../docs/ideas/0008-domain-ai-expert.md) (Q6, Q10, Q19, Q20, Q23)

## Context
Spec 0008 needs every inferred triple to come with an exact reasoning chain that ends in stated triples (FR-3, FR-8), from RDFS plus an OWL 2 RL subset, plus a case-analysis rule for covering axioms that OWL 2 RL lacks (Q20). The output must be the same on every run, and loading plus reasoning over ACME v2 must take under 2 s. ACME's "promote directly from DEV to PRD is False" also needs FunctionalProperty and AllDifferent.

## Decision
We will write a forward-chaining rule engine in TypeScript over the N3.js-parsed triples. It has a typed table of named rules (W3C OWL 2 RL names where they exist), semi-naive evaluation to a fixpoint, and one stored derivation (rule + premises) per inferred triple, the first one found in a fixed order. It records clashes as inconsistencies with chains, and runs covering axioms as depth-1 trial closures (`cov-one`, `cov-none`). The same engine checks hypotheses for statement verdicts (ADR-0003).

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| EYE-JS (`eyereasoner`) | Mature N3 reasoner, proof output | OWL RL still written as N3 rules; WASM Prolog blob; proofs need converting; covering case analysis awkward | More glue than engine |
| N3.js built-in Reasoner | Already a dependency | No provenance, no clash detection | Would need forking |
| JVM DL reasoner (HermiT, Pellet) | Complete OWL 2 DL | Second runtime; justifications expensive | Rejected at spec stage (Q10) |

## Consequences
- **Positive:** exact, deterministic chains; easy to add a rule; every rule has its own unit test (AC-3); no heavy dependency.
- **Negative / trade-offs:** we maintain about 40 rules; incomplete by design (RL), so some questions answer Unknown.
- **Follow-up:** `reasoner` component in components.json and architecture.md; FR-3 rule list extended (Q23).
