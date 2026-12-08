# 0014 · The platform services are AWS, Databricks and Power BI

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> Let's rename terms:
> PS-A -> AWS
> PS-B -> Databricks
> PS-C -> Power BI

Typed in the chat, handled as `/define-term`.

## Refinements

None.

## Conflicts

No logical conflict: only names change. The three services stay a closed list, all different, never an Environment, and part of the platform. None of the new names is in use yet.

Not aligned with statement 0003, which names the services PS-A, PS-B and PS-C. Its words stay as they are; this statement gives the new names.

What uses the terms: the definition and closed list of `:PlatformService`, the "all different" rule, the `:consistsOf` facts, the 4 UAT items of statement 0003 (already committed), the grid rows in the layout files L1 to L4, and `tools/ontology/acme-b-grid.test.mjs`.

## Alternatives

Both were tried on a copy with the offline reasoner.

**A. Rename fully, in a new version v2.0 (recommended).** Identifiers, labels and definitions change: `:PS-A` → `:AWS`, `:PS-B` → `:Databricks`, `:PS-C` → `:PowerBI` (label "Power BI"; an identifier has no space). The 4 committed UAT items of statement 0003 fail with the old names, so `data/README.md` asks for a new MAJOR directory; with the new names they pass. Layouts and the grid test are renamed too. Cost: a second directory; v1.0 stays with the old names.

**B. Change only the displayed names, in v1.0.** Labels and definitions change, the identifiers stay `:PS-A`, `:PS-B`, `:PS-C`. All UATs pass unchanged and the layouts keep working. Cost: the Turtle file and the UATs keep the old names, so readers must know that `:PS-A` means AWS.

**C. Rename fully, in v1.0.** The same model as A, without a new directory. Cost: an exception to the version rule, because committed UATs are edited.

Recommended: A, because it is a real rename and follows the version rule.

## Proposed UATs

None new, because the meaning does not change. With A and C the 4 items of statement 0003 get the new names.

## Decision

Alternative C: rename fully, in v1.0. The user chose this exception to the version rule in `data/README.md`; no reason was given. Approved on 2026-12-08.

## Result

- `:PS-A` → `:AWS`, `:PS-B` → `:Databricks`, `:PS-C` → `:PowerBI` (label "Power BI"), with their labels and definitions, the definition and closed list of `:PlatformService`, the "all different" rule and the `:consistsOf` facts. Levels and status are unchanged.
- [uat-statement-0003-platform-services.yaml](../UAT/uat-statement-0003-platform-services.yaml): the 4 items use the new names, with the same expected answers. `S2-ps-a-is-part-of-the-platform` → `S2-aws-is-part-of-the-platform`, `S3-ps-a-is-an-environment` → `S3-aws-is-an-environment`.
- Diagram: the grid rows in the layout files L1 to L4 and in `tools/ontology/acme-b-grid.test.mjs` are renamed.
- Statement 0003 stays CONFIRMED. It and statement 0011 keep the old names in their text.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should PS-A, PS-B and PS-C be renamed to AWS, Databricks and Power BI in the ACME "b" ontology? Changing the identifiers breaks 4 committed UATs, which by the repo's rule means a new major version.
**Options offered:** A. Full, new v2.0 (Recommended) / B. Labels only, v1.0 / C. Full, in v1.0
**A:** C. Full, in v1.0

### 2026-12-08 · Q2
**Q:** [define-term · approval] PS-A, PS-B and PS-C are now AWS, Databricks and Power BI in the ACME "b" ontology v1.0, including the 4 UATs of statement 0003 and the diagram layouts. All UATs pass offline. Do you approve? For other names or definitions, type them under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
