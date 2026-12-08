# 0017 · Remove: ProductTeam can use IDPP

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /remove-relation ProductTeam "can use" IDPP

## Refinements

None.

## Conflicts

The relation comes from statement 0016 (alternative B) and is stated only there, as a rule on `:ProductTeam`. Tried on a copy with the offline reasoner:

- "A ProductTeam can use IDPP" goes from True to Unknown, so nothing else implies it. "A ProductTeam can use the platform" (statement 0004) stays True.
- Impacted UAT items, both in `uat-statement-0016-idpp.yaml` and not committed yet: `S3-product-team-can-use-idpp` fails; `S4-every-product-team-uses-idpp` still passes, but loses its purpose, to protect that "can use" does not mean "uses". All other items pass.
- `:canUse` stays, because statement 0004 uses it. The definition of `:IDPP` stays.

## Alternatives

None: a removal.

## Proposed UATs

None: a removal.

## Decision

Remove the relation and both impacted UAT items, in v1.0. Approved on 2026-12-08; no reason was given.

## Result

Removed from `ontology.owl.ttl`:

```turtle
# Every ProductTeam can use IDPP. The level on the restriction draws it as an arrow.
:ProductTeam rdfs:subClassOf
    [ a owl:Restriction ;
      owl:onProperty :canUse ;
      owl:hasValue :IDPP ;
      :level 1 ] .
```

Removed from [uat-statement-0016-idpp.yaml](../UAT/uat-statement-0016-idpp.yaml), with the sentence about S4 in its header comment:

```yaml
- id: S3-product-team-can-use-idpp
  kind: statement
  input: A ProductTeam can use IDPP.
  level: 1
  expect: { overall: "True", parts: ["True"] }
  reference:
    - given: ["_:x a :ProductTeam"]
      claim: ["_:x :canUse :IDPP"]
  requiredIris: [":ProductTeam", ":canUse", ":IDPP"]
- id: S4-every-product-team-uses-idpp
  kind: statement
  input: Every ProductTeam uses IDPP.
  level: 1
  expect: { overall: "Unknown", parts: ["Unknown"] }
  reference:
    - given: ["_:x a :ProductTeam"]
      claim: ["_:x :uses :IDPP"]
  requiredIris: [":ProductTeam", ":IDPP"]
```

- Diagram: the arrow "can use value" from ProductTeam to IDPP is gone. The layout files were not changed.
- Statement 0016 stays CONFIRMED, partly removed. The model is now its alternative A.

## Q&A log

### 2026-12-08 · Q1
**Q:** [remove-relation · approval] Remove the relation ProductTeam "can use" IDPP from the ACME "b" ontology v1.0, together with 2 UAT items (S3 "A ProductTeam can use IDPP" and S4 "Every ProductTeam uses IDPP")? To keep or reword a UAT, type it under Other.
**Options offered:** Remove / Cancel
**A:** Remove
