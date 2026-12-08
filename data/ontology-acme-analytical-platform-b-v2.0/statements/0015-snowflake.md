# 0015 · Snowflake

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term "Snowflake" "Snowflake is an EDW (Enterprise DataWarehouse) PlatformService"

## Refinements

None.

## Conflicts

Neither Snowflake nor EDW exists yet, under any name.

**Contradicts statement 0003** ("The AcmeAnalyticalPlatform consists of PlatformServices: PS-A, PS-B, PS-C", now AWS, Databricks and Power BI, statement 0014). It was modelled as a closed list: `:PlatformService owl:equivalentClass [ owl:oneOf ( :AWS :Databricks :PowerBI ) ]`. The reasoner answers False to "there is a PlatformService other than these three". Ways out: extend the list (A, B), open it (C), or withdraw this statement.

## Alternatives

All were tried on a copy: they parse, cause no inconsistency and pass all existing UATs. In all of them `:Snowflake` is a named individual at level 1, label "Snowflake", definition "The EDW (Enterprise Data Warehouse) platform service of the ACME analytical platform.", and different from the other three services. The diagram shows it as a fourth row of the platform grid at every level.

Added by Claude, not in the description: `:AcmeAnalyticalPlatform :consistsOf :Snowflake`, as for the other services.

**A. Extend the closed list, EDW in the definition (recommended).**

```turtle
:PlatformService owl:equivalentClass [ a owl:Class ; owl:oneOf ( :AWS :Databricks :PowerBI :Snowflake ) ] .
:Snowflake a owl:NamedIndividual , :PlatformService .
:AcmeAnalyticalPlatform :consistsOf :Snowflake .
```

Follows: Snowflake is part of the platform, and a fifth service is a contradiction. Cost: "EDW" is only text, and every new service means changing the list.

**B. Extend the closed list, EDW as its own kind.** Like A, plus:

```turtle
:EnterpriseDataWarehouse a owl:Class ; rdfs:subClassOf :PlatformService ; skos:altLabel "EDW"@en .
:Snowflake a :EnterpriseDataWarehouse .
```

Follows: also, Snowflake is an EDW. Open: whether Databricks is one too. Cost: one more class at level 1 with a single known member, and its definition needs the user's words.

**C. Open the list, EDW in the definition.** Like A, but the `owl:oneOf` rule is removed.

Follows: Snowflake is part of the platform. Open: whether there are more services. Cost: reverses the closed list picked for statement 0003. New services no longer contradict the ontology.

Recommended: A. It keeps the closed list the user picked for statement 0003 and adds only what the description says.

## Proposed UATs

Verdicts from the offline reasoner.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | Question: What is Snowflake? (offline: the terms exist) | pass | pass | pass |
| 2 | Snowflake is a PlatformService. | True | True | True |
| 3 | Snowflake is part of the AcmeAnalyticalPlatform. | True | True | True |
| 4 | There is a PlatformService other than AWS, Databricks, Power BI and Snowflake. | False | False | Unknown |
| 5 | Databricks is an Enterprise Data Warehouse. | no such term | Unknown | no such term |

## Decision

Alternative A (extend the closed list, EDW in the definition), with UATs 1, 2 and 3. Approved on 2026-12-08, at level 1.

## Result

- Added the individual `:Snowflake`, a `:PlatformService`, level 1, CONFIRMED, and the fact `:AcmeAnalyticalPlatform :consistsOf :Snowflake`.
- `:PlatformService` (statement 0003): the closed list and the definition now name four services; the "all different" rule includes `:Snowflake`. Statement 0003 stays CONFIRMED; its list is extended by this statement.
- Added [uat-statement-0015-snowflake.yaml](../UAT/uat-statement-0015-snowflake.yaml): `Q1-what-is-snowflake`, `S1-snowflake-is-a-platform-service`, `S2-snowflake-is-part-of-the-platform`. No UAT checks that the list is closed.
- Diagram: Snowflake is a fourth row of the platform grid at every level. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] Snowflake contradicts statement 0003, which says AWS, Databricks and Power BI are all the PlatformServices there are. How should Snowflake be added? To change the description, definition or level, or to withdraw it, type it under Other.
**Options offered:** A. Extend the list (Recommended) / B. Extend, EDW as a kind / C. Open the list
**A:** A. Extend the list (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which of these UATs for Snowflake should be added? (For UAT 5 "Databricks is an Enterprise Data Warehouse", which needs B, type the number under Other.)
**Options offered:** 1. What is Snowflake? / 2. Is a PlatformService / 3. Is part of the platform / 4. No fifth service
**A:** 1. What is Snowflake?, 2. Is a PlatformService, 3. Is part of the platform

### 2026-12-08 · Q3
**Q:** [define-term · approval] Snowflake is now the fourth PlatformService in the ACME "b" ontology v1.0, defined as "The EDW (Enterprise Data Warehouse) platform service of the ACME analytical platform.", and part of the platform, with 3 UATs. All UATs pass offline. Do you approve? For another definition or level, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
