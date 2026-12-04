# 0014 · A fixed pass rule for the live UAT instead of "re-run until pass"

- **Status:** captured
- **Scope:** TBD (mentions: domain-ai-expert, UAT sets in `data/ontology-acme-analytical-platform/UAT/`)
- **Captured:** 2026-12-04
- **Spec:** _none yet_

## Original idea

> Replace "re-run until pass" with a fixed rule. For example, run each item N times (say 3) and require N/N, or report each item's pass rate against a threshold.

Context (not part of the idea): the live-UAT findings that led to it are in idea [0013](0013-personal-engineer-budget.md), Q&A log Q31–Q33. Besides the rule, they found three ways the scorer fails a correct answer: a correct verdict split into more parts than expected (`score.ts` compares the part lists exactly), a `requiredIris` entry that is one of several equivalent properties (`:hasBudget` vs its inverse `:budgetOf`), and a statement encoded as an existential claim that the reasoner can only answer Unknown.

## Q&A log
