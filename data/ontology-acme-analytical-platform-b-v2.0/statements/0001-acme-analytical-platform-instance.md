# 0001 · There is an AcmeAnalyticalPlatform instance

- **Date:** 2026-12-07
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> "There is an AcmeAnalyticalPlatform instance" at level-1.

## Refinements

None.

## Conflicts

None found. This is the first statement, and the ontology only holds the helper terms `:level` and `:status`.

## Alternatives

Labels, definitions, `:level 1` and `:status` are left out of the sketches; every new term gets them. All four were tried on a copy: they parse and cause no inconsistency.

**A. Only the thing.** The platform exists, without saying what kind of thing it is (as in ACME v4.0).

```turtle
:AcmeAnalyticalPlatform a owl:NamedIndividual , owl:Thing .
```

Follows: it exists. Cost: there is no concept "analytical platform" to attach rules to; it can be added later.

**B. The thing and its kind (recommended).** AnalyticalPlatform is a kind of thing, and ACME's platform is one of them.

```turtle
:AnalyticalPlatform a owl:Class .
:AcmeAnalyticalPlatform a owl:NamedIndividual , :AnalyticalPlatform .
```

Follows: rules about analytical platforms will also hold for ACME's. Open: whether there are others. Cost: one concept the statement does not name.

**C. The one and only.** Like B, and ACME's platform is the only AnalyticalPlatform there is.

```turtle
:AnalyticalPlatform a owl:Class ;
    owl:equivalentClass [ a owl:Class ; owl:oneOf ( :AcmeAnalyticalPlatform ) ] .
:AcmeAnalyticalPlatform a owl:NamedIndividual , :AnalyticalPlatform .
```

Follows: a second, different AnalyticalPlatform is a contradiction. Cost: claims more than the statement; adding another platform later is a breaking change.

**D. AcmeAnalyticalPlatform is the kind.** There can be several ACME analytical platforms, and one instance exists.

```turtle
:AcmeAnalyticalPlatform a owl:Class .
:acmeAnalyticalPlatform1 a owl:NamedIndividual , :AcmeAnalyticalPlatform .
```

Follows: the instance is an AcmeAnalyticalPlatform. Cost: two similar names, confusing for newcomers; only useful with several platforms at ACME.

**Recommended: B.** An instance is always an instance of something. B names that something, and does not claim that there are no others.

## Proposed UATs

Verdicts from the offline reasoner; "–" means the terms do not exist in that alternative.

| # | UAT | A | B | C | D |
|---|-----|---|---|---|---|
| 1 | Question at level 1: What is the AcmeAnalyticalPlatform? (offline: the term exists) | pass | pass | pass | pass |
| 2 | The AcmeAnalyticalPlatform is one concrete thing. | True | True | True | Unknown |
| 3 | The AcmeAnalyticalPlatform is an AnalyticalPlatform. | – | True | True | – |
| 4 | There is another AnalyticalPlatform besides the AcmeAnalyticalPlatform. | – | Unknown | False | – |
| 5 | The AcmeAnalyticalPlatform is at level 1. | True | True | True | True |

## Decision

Alternative A (only the thing), with UATs 1 and 2. UATs 3 and 4 do not apply to A; UAT 5 was not picked. Approved on 2026-12-07 with the short definition.

## Result

- Added the individual `:AcmeAnalyticalPlatform` (`owl:NamedIndividual`, `owl:Thing`; level 1, CONFIRMED).
- Added [uat-statement-0001-acme-analytical-platform-instance.yaml](../UAT/uat-statement-0001-acme-analytical-platform-instance.yaml): `Q1-what-is-the-platform`, `S1-one-concrete-thing`.

## Q&A log

### 2026-12-07 · Q1
**Q:** [add-statement · modelling alternative] How should "There is an AcmeAnalyticalPlatform instance" be modelled? To change the statement instead, type the new wording under Other.
**Options offered:** B. Thing and its kind (Recommended) / A. Only the thing / C. The one and only / D. It is the kind
**A:** A. Only the thing

### 2026-12-07 · Q2
**Q:** [add-statement · UATs, part 1] Which of these UATs about the AcmeAnalyticalPlatform itself should be added?
**Options offered:** 1. What is it? / 2. One concrete thing / 5. At level 1
**A:** 1. What is it?, 2. One concrete thing

### 2026-12-07 · Q3
**Q:** [add-statement · UATs, part 2] Which of these UATs about the kind AnalyticalPlatform should be added? They only work with alternative B or C.
**Options offered:** 3. Is an AnalyticalPlatform / 4. Another platform
**A:** I selected option A, so UATs 3,4 is out-of-scope.

### 2026-12-07 · Q4
**Q:** [add-statement · approval] Statement 0001 added the individual :AcmeAnalyticalPlatform (level 1, definition "The analytical platform of the ACME corporation.") and 2 UATs, which pass offline. Do you approve? For another definition or a new wording of the statement, type it under Other.
**Options offered:** Approve / Approve, v4.0 definition / Pick another alternative / Withdraw
**A:** Approve
