# 0019 · AnalyticalApplication and AI Application become AnalyticalApp and AI App

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> I want to rename these lables in the UI:
> AnalyticalApplication -> AnalyticalApp
> "AI Application" -> "AI App"

Typed in the chat, handled as `/define-term`.

## Refinements

2026-12-08, after the labels were changed, to rename the identifiers too:

> Let's rename the identifiers as well:
> AnalyticalApplication -> AnalyticalApp
> AIApplication -> AIApp
>
> in both ontologies

"Both ontologies" are this one and ACME v4.0.

## Conflicts

No logical conflict: only names change, and neither new name was in use. Statements 0007, 0008 and 0010 keep the old names in their text.

The UATs of statements 0007 and 0010 name the old identifiers. They were not committed yet, and no UAT of v4.0 names them, so the version rule in `data/README.md` does not ask for a new MAJOR directory.

## Alternatives

**A. Labels only (recommended).** Change `rdfs:label`, which is what the diagram editor shows. Layouts and UATs keep working. Cost: identifiers and labels differ.

**B. Identifiers too.** Also rename the identifiers, in the layouts, UATs, tests and check scripts that use them. Cost: more files change.

## Proposed UATs

None new, because the meaning does not change. With B the items of statements 0007 and 0010 get the new names.

## Decision

Alternative B, in both ontologies. The user asked for the exact names; no reason was given.

## Result

- `:AnalyticalApplication` → `:AnalyticalApp`, label "AnalyticalApp". `:AIApplication` → `:AIApp`, label "AI App". Definitions, levels and status are unchanged here.
- The UAT items of statements 0007 and 0010 use the new names, with the same expected answers. Their ids end in or contain `-app` instead of `-application`; the file names stay.
- The layout files L1 to L4 use the new identifiers.
- ACME v4.0: the same identifiers and labels, in the ontology and its layouts. `tools/ontology/acme-frames.test.mjs`, `check-personal-engineer-budget.mjs` and the three baseline lists in `tools/ontology/fixtures/` follow.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · approval] Do you approve the two new labels in "b"?
**Options offered:** none (open question)
**A:** Not answered directly; see the answer to Q2.

### 2026-12-08 · Q2
**Q:** [Claude] Should I fix v4.0 by restoring the old identifiers and changing only the labels to "AnalyticalApp" and "AI App"?
**Options offered:** Restore the identifiers, change only the labels (recommended) / Finish the identifier rename in all the layouts and checks
**A:** "Let's rename them in v4.0 ontology as well."

### 2026-12-08 · Q3
**Q:** [define-term · modelling alternative] Do you want the identifiers renamed too, or only the labels?
**Options offered:** A. Labels only (recommended) / B. Identifiers too
**A:** "Let's rename the identifiers as well: AnalyticalApplication -> AnalyticalApp, AIApplication -> AIApp, in both ontologies"
