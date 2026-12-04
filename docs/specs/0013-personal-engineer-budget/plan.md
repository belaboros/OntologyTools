# Plan 0013 · PersonalEngineerBudget: a per-person LAB budget for self-education and experimentation

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-04

## Approach
There are four deliverables, the same as for spec 0011. None touches an app.

1. **The model.** `acme-analytical-platform-v3.owl.ttl` is edited in place. A new section `Engineers and personal budgets` goes at the end of the file, after the `Workload budgets` section. It holds every new element, plus the covering axiom of `:PlatformResource`, the disjointness of the two resource kinds, and `:FundedPlatformResource rdfs:subClassOf :TeamPlatformResource`, as separate statements. Eight existing statements change in place: the two ProductTeam restrictions (and their `# 5.` comment) leave the `:PlatformResource` block, and the definitions of `:PlatformResource`, `:createdBy`, `:ownedBy`, `:FundedPlatformResource` and `:Budget`, the range of `:createdBy`, and the scopeNotes of `:LAB` and `:CollectiveLabBudget` change. Each new restriction is written on one line, as in spec 0011, so the tests can remove or add exactly one line when they build altered copies. The Turtle is below.
2. **The structural check (FR-9).** `tools/ontology/check-personal-engineer-budget.mjs` checks AC-1 … AC-8 against v3, with the PASS/FAIL output and exit codes of the other checks (ADR-1020). It reuses `acme-check.mjs`. Five small helpers it needs live today inside one check each: `disjointGroup` and `unionSuperClass` in `check-departments.mjs`, and `exactlyOne`, `notFunctional` and `noUpperBound` in `check-workload-budget.mjs`. They move into `acme-check.mjs` first, with no change in behaviour.
3. **The UAT (FR-10, FR-11).** `UAT/uat-0013-personal-engineer-budget.yaml`, a row and its commands in `UAT/README.md`, and `tools/ontology/uat-0013.test.mjs` on `uat-offline.mjs`, as for 0011. `20_run_all_UAT.sh` picks up the new file by itself.
4. **Docs.** `tools/ontology/README.md`, the root `CLAUDE.md` Conventions, the root `package.json` script `check:personal-engineer-budget`, and dated notes on spec 0010 FR-8 and spec 0011 FR-8 (text below).

**No change to the 0005, 0010 and 0011 checks (FR-9).** A scratch copy of v3 with the draft model below passes `check-departments.mjs` (9 of 9) and `check-workload-budget.mjs` (8 of 8). The new elements are outside what those checks pin. Their "properties with a budget domain" lists cover only `:Budget`, `:CollectiveLabBudget` and `:WorkloadBudget`, and `:FundedPlatformResource rdfs:subClassOf :PlatformResource` stays. `check-promotion-steps.mjs` reads v3 only with `--v3`. Only the refactor of step 2 touches their code.

**Reasoner findings during planning.** On the same scratch copy, the domain-ai-expert eval command with `--offline` gave these verdicts (`given` → `claim`):

| # | Reference | Draft model | Draft without `:FundedPlatformResource ⊑ :TeamPlatformResource` |
|---|---|---|---|
| 1 | `_:b a :PersonalEngineerBudget` → `_:b a :Budget` | True | True |
| 2 | `_:b a :PersonalEngineerBudget` → `_:b :paysForEnvironment :LAB` | True | True |
| 3 | `_:r a :PersonalPlatformResource` → `_:r a :TeamPlatformResource` | False | False |
| 4 | `_:r a :PersonalPlatformResource`, `_:s a :LAB_to_DEV` → `_:s :promotes _:r` | False | **Unknown** |
| 5 | `_:r a :PersonalPlatformResource`, `_:b a :WorkloadBudget` → `_:b :paysForResource _:r` | False | **Unknown** |
| 6 | `_:e a :Engineer` → `_:e a :Team` | False | False |
| 7 | `_:e a :Engineer` → `_:e a :ProductTeam` | False | False |
| 8 | `_:r a :FundedPlatformResource` → `_:r a :TeamPlatformResource` | True | **Unknown** |
| 9 | `_:b :paysForPersonalResource _:r` → `_:b a :PersonalEngineerBudget`, `_:r a :PersonalPlatformResource` | True | True |
| 10 | `_:r :paidByPersonalEngineerBudget _:b` → `_:b :paysForPersonalResource _:r` | True | True |
| 11 | `_:r a :PlatformResource`, `_:r :ownedBy _:t`, `_:t a :ProductTeam` → `_:r a :TeamPlatformResource` | Unknown | Unknown |
| 12 | `_:d a :PlatformDepartment`, `_:b a :PersonalEngineerBudget` → `_:d :hasBudget _:b` | Unknown | Unknown |

So the NFR holds. Rows 4 and 5 are refuted only through the disjointness of the two kinds and FundedPlatformResource ⊑ TeamPlatformResource. Row 11 is the open world: the covering rule does not decide the kind of a resource from a ProductTeam owner, as the edge cases say. Row 12 shows that any kind of Department may hold a PersonalEngineerBudget (unlike the WorkloadBudget, 0011 S4). The UAT sets of 0010 (10/10) and 0011 (11/11) still pass offline on the draft.

### The new Turtle (labels, definitions and scopeNotes are worded here, as the spec leaves it to `/plan`)
**Changed in place.** Every other triple of these subjects stays.

```turtle
# :ownedBy: new definition (was "The team that is accountable for an element.")
skos:definition "Who is accountable for an element: a team, or, for a PersonalPlatformResource, the Engineer who created it."@en ;

# :createdBy: new definition and range (was "The ProductTeam that created a PlatformResource." and :ProductTeam)
skos:definition "Who created a PlatformResource: a ProductTeam for a TeamPlatformResource, an Engineer for a PersonalPlatformResource."@en ;
rdfs:range [ a owl:Class ; owl:unionOf ( :ProductTeam :Engineer ) ] ;

# :PlatformResource: new definition; the "# 5." comment and the two restrictions with owl:onClass :ProductTeam
# are removed from its block (they move to :TeamPlatformResource). "# 3." (createdWith) and "# 6." (createdIn LAB) stay.
skos:definition "An analytical product resource created via one or more PlatformServices. PlatformResources are hosted in the platform, but owned by its users. Every PlatformResource is either a TeamPlatformResource, created and owned by one ProductTeam, or a PersonalPlatformResource, created and owned by one Engineer; never both."@en ;

# :FundedPlatformResource: new definition (was "A PlatformResource that has a WorkloadBudget. …")
skos:definition "A TeamPlatformResource that has a WorkloadBudget. Only FundedPlatformResources are promoted from LAB to DEV, from DEV to ACC and from ACC to PRD, so a PersonalPlatformResource is never promoted."@en ;

# :Budget: new definition
skos:definition "Money a Department provides to pay for its teams' or its engineers' use of the AcmeAnalyticalPlatform. The kinds of Budget are its sub-classes. There are three: CollectiveLabBudget, which a ProductDepartment shares among its ProductTeams to pay for experimentation in LAB; WorkloadBudget, which pays for running PlatformResources in DEV, ACC and PRD, and in LAB too; and PersonalEngineerBudget, which any kind of Department may give to one of its Engineers to pay for that Engineer's own PersonalPlatformResources in LAB. More kinds may follow, and any kind of Department may hold them."@en ;

# :LAB: today's scopeNote, with one sentence appended
skos:scopeNote "… it stops when its WorkloadBudget runs out. PersonalPlatformResources are not paid by the CollectiveLabBudget either: the PersonalEngineerBudget of the Engineer who owns one pays for it, so it keeps running when the CollectiveLabBudget is at 0 and stops when that PersonalEngineerBudget runs out."@en ;

# :CollectiveLabBudget: today's scopeNote, with one sentence appended
skos:scopeNote "… and the department can no longer use them. The CollectiveLabBudget never pays for PersonalPlatformResources: only the PersonalEngineerBudget of the Engineer who owns one pays for it."@en ;
```

**Appended at the end of the file.**

```turtle
#############################################################
#############  Engineers and personal budgets   #############
#############################################################
# Spec 0013. Concepts and generic rules only: no engineers, budget instances, amounts, balances or periods.
# Enforcement (stopping and deleting resources, labels on resources) is policy and automation outside the ontology.

# Engineers: people in teams; never a Team.
:Engineer a owl:Class ;
    rdfs:subClassOf
        [ a owl:Restriction ; owl:onProperty :worksInDepartment ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :Department ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :memberOf ; owl:someValuesFrom :Team ; :level 3 ; :status :CONFIRMED ] ;
    rdfs:label "Engineer"@en ;
    skos:definition "A person at ACME who works with the AcmeAnalyticalPlatform. An Engineer works in exactly one Department and is a member of one or more Teams, of any kind."@en ;
    skos:scopeNote "Every Team an Engineer is a member of belongs to the Engineer's own Department. The Department may give the Engineer a PersonalEngineerBudget, with which the Engineer creates PersonalPlatformResources in LAB, whatever the kind of their Teams."@en ;
    :level 3 ; :status :CONFIRMED .

[] a owl:AllDisjointClasses ;
    owl:members ( :Engineer :Team ) .

:worksInDepartment a owl:ObjectProperty , owl:FunctionalProperty ;
    rdfs:label "works in department"@en ;
    skos:definition "The one Department an Engineer works in."@en ;
    rdfs:domain :Engineer ; rdfs:range :Department ;
    owl:inverseOf :hasEngineer ;
    :level 3 ; :status :CONFIRMED .

:hasEngineer a owl:ObjectProperty ;
    rdfs:label "has engineer"@en ;
    skos:definition "An Engineer who works in the Department."@en ;
    :level 3 ; :status :CONFIRMED .

:memberOf a owl:ObjectProperty ;
    rdfs:label "member of"@en ;
    skos:definition "A Team the Engineer is a member of. An Engineer is a member of one or more Teams."@en ;
    rdfs:domain :Engineer ; rdfs:range :Team ;
    owl:inverseOf :hasMember ;
    :level 3 ; :status :CONFIRMED .

:hasMember a owl:ObjectProperty ;
    rdfs:label "has member"@en ;
    skos:definition "An Engineer who is a member of the Team."@en ;
    :level 3 ; :status :CONFIRMED .

# PlatformResource splits into two disjoint kinds that cover it (spec 0013 FR-3, idea Q17).
:TeamPlatformResource a owl:Class ;
    rdfs:subClassOf :PlatformResource ,
        [ a owl:Restriction ; owl:onProperty :createdBy ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductTeam ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductTeam ; :level 3 ; :status :CONFIRMED ] ;
    rdfs:label "TeamPlatformResource"@en ;
    skos:definition "A PlatformResource created by and owned by exactly one ProductTeam. Only TeamPlatformResources can be promoted out of LAB, and only once they have a WorkloadBudget (FundedPlatformResource)."@en ;
    :level 3 ; :status :CONFIRMED .

:PersonalPlatformResource a owl:Class ;
    rdfs:subClassOf :PlatformResource ,
        [ a owl:Restriction ; owl:onProperty :createdBy ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :Engineer ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :Engineer ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :paidByPersonalEngineerBudget ; owl:someValuesFrom :PersonalEngineerBudget ; :level 3 ; :status :CONFIRMED ] ;
    rdfs:label "PersonalPlatformResource"@en ;
    skos:definition "A PlatformResource that one Engineer creates and owns in LAB for self-education and experimentation, paid by that Engineer's PersonalEngineerBudget."@en ;
    skos:scopeNote "It is created and owned by the same Engineer, who may be a member of any kind of Team, a PlatformTeam too. It stays in LAB and is never promoted: it can have no WorkloadBudget, so it is never a FundedPlatformResource. It is paid only from the PersonalEngineerBudget of the Engineer who owns it, never from the CollectiveLabBudget or a WorkloadBudget, and it carries labels or properties that identify that budget. It is not shared with other Engineers and is not handed over to a team: a ProductTeam that wants to use it copies its source code into a new TeamPlatformResource."@en ;
    :level 3 ; :status :CONFIRMED .

:PlatformResource rdfs:subClassOf [ a owl:Class ; owl:unionOf ( :TeamPlatformResource :PersonalPlatformResource ) ] .

[] a owl:AllDisjointClasses ;
    owl:members ( :TeamPlatformResource :PersonalPlatformResource ) .

# Only team resources are promoted (spec 0013 FR-3).
:FundedPlatformResource rdfs:subClassOf :TeamPlatformResource .

# The personal budget.
:PersonalEngineerBudget a owl:Class ;
    rdfs:subClassOf :Budget ,
        [ a owl:Restriction ; owl:onProperty :budgetOf ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :Department ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :allocatedTo ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :Engineer ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :paysForEnvironment ; owl:hasValue :LAB ; :level 3 ; :status :CONFIRMED ] ;
    rdfs:label "PersonalEngineerBudget"@en ;
    skos:altLabel "LearningBudget"@en ;
    skos:definition "A Budget that a Department gives to one of its Engineers, for one period, to learn and try new features of the platform in LAB on their own. It pays only for that Engineer's PersonalPlatformResources."@en ;
    skos:scopeNote "Any kind of Department may give PersonalEngineerBudgets to its own Engineers. It is optional: the Department decides which Engineers get one and how much. It is for self-education and experimentation in LAB only. An Engineer has at most one PersonalEngineerBudget per period, typically a quarter; the Department may choose another period (validFrom, validTo). It pays only for the PersonalPlatformResources of the Engineer it is allocated to, and they are paid only from it, never from the CollectiveLabBudget or a WorkloadBudget. Those resources carry labels or properties that identify the budget. A balance of 0 is a hard stop: the PersonalPlatformResources it pays for are stopped at once; they start again if the Department tops the budget up, and they are deleted at the end of the period unless the Engineer has a PersonalEngineerBudget for the next period. When the Engineer leaves the Department, or gets no PersonalEngineerBudget for the next period, their PersonalPlatformResources are deleted."@en ;
    :level 3 ; :status :CONFIRMED .

# The kinds of Budget are disjoint (spec 0013 FR-6, idea Q34).
[] a owl:AllDisjointClasses ;
    owl:members ( :CollectiveLabBudget :WorkloadBudget :PersonalEngineerBudget ) .

:allocatedTo a owl:ObjectProperty , owl:FunctionalProperty ;
    rdfs:label "allocated to"@en ;
    skos:definition "The one Engineer a PersonalEngineerBudget is for."@en ;
    rdfs:domain :PersonalEngineerBudget ; rdfs:range :Engineer ;
    owl:inverseOf :hasPersonalEngineerBudget ;
    :level 3 ; :status :CONFIRMED .

:hasPersonalEngineerBudget a owl:ObjectProperty ;
    rdfs:label "has personal engineer budget"@en ;
    skos:definition "A PersonalEngineerBudget of the Engineer. An Engineer has at most one per period, so it can have several over time."@en ;
    :level 3 ; :status :CONFIRMED .

:paysForPersonalResource a owl:ObjectProperty ;
    rdfs:label "pays for personal resource"@en ;
    skos:definition "A PersonalPlatformResource that the PersonalEngineerBudget pays for. One PersonalEngineerBudget may pay for several."@en ;
    rdfs:domain :PersonalEngineerBudget ; rdfs:range :PersonalPlatformResource ;
    owl:inverseOf :paidByPersonalEngineerBudget ;
    :level 3 ; :status :CONFIRMED .

:paidByPersonalEngineerBudget a owl:ObjectProperty ;
    rdfs:label "paid by personal engineer budget"@en ;
    skos:definition "The PersonalEngineerBudget that pays for the PersonalPlatformResource. It has one per period, so it can have several over its life."@en ;
    :level 3 ; :status :CONFIRMED .
```

The inverse properties get no domain or range of their own (as `:hasTeam`, `:hasWorkloadBudget`). The union and the `AllDisjointClasses` nodes get no `:level`, like those of the Team split (spec 0010); FR-8 asks a level only of the restrictions.

### Notes added to specs 0010 and 0011
- Under the FR table of spec 0010: **Note (2026-12-04) on FR-8:** narrowed by spec [0013](../0013-personal-engineer-budget/spec.md) FR-7. The CollectiveLabBudget does not pay for PersonalPlatformResources; the PersonalEngineerBudget of their owner does. Spec 0013 FR-3 also moves the "created by / owned by exactly one ProductTeam" restrictions from `:PlatformResource` to `:TeamPlatformResource`.
- Under the FR table of spec 0011: **Note (2026-12-04) on FR-5 and FR-8:** extended by spec [0013](../0013-personal-engineer-budget/spec.md). `:FundedPlatformResource` is now also a sub-class of `:TeamPlatformResource`, so only team resources are promoted (FR-3); the CollectiveLabBudget does not pay for PersonalPlatformResources (FR-7); `:Budget`'s definition names three kinds.

## Alternatives considered
- **Where the moved ProductTeam restrictions and the new axioms on existing classes go:** rewrite the `:PlatformResource` block with the covering axiom in it, or remove only the two restrictions there and state everything new in the new section. → The new section. The diff of the existing block is a deletion only, and every axiom of spec 0013 is in one place, as for spec 0011. The diagram editor and the reasoner read the triples, not the layout.
- **How `:Engineer` and `:Team` are disjoint:** `owl:disjointWith` or `owl:AllDisjointClasses`. → `AllDisjointClasses`: the form the file already uses for the Team and Department splits, and one the reasoner refutes with (rows 6 and 7).
- **The UAT reference of "a PersonalPlatformResource can be promoted from LAB to DEV":** claim `_:r a :FundedPlatformResource`, or claim the `:promotes` triple given a step. → The triple (row 4). It is how a reader states promotion, and it refutes through the step's `allValuesFrom`, the sub-class link and the disjointness, the chain the NFR names. The class form would skip the step.
- **Where the five helpers come from:** copy them into the new check, or move them into `acme-check.mjs`. → Move them, in their own task, before the new check, with the outputs of `check-departments` and `check-workload-budget` compared before and after (the 0011 T1 pattern). Copying would make three variants of `disjointGroup`-like code.
- **An ADR:** the split of `:PlatformResource` is a model decision, recorded in the spec and the idea's Q&A log (Q14, Q17). It changes no library, contract, env variable or repo rule, so no ADR, as for specs 0010 and 0011.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl` | changed | The model of FR-1 … FR-8 (Turtle above) |
| `data/ontology-acme-analytical-platform/UAT/uat-0013-personal-engineer-budget.yaml` | new | UAT items of FR-10 in the golden format |
| `data/ontology-acme-analytical-platform/UAT/README.md` | changed | A row for the 0013 set, its offline and live commands, `--only` example |
| `tools/ontology/acme-check.mjs` | changed | Adds `disjointGroup`, `unionSuperClass`, `exactlyOne`, `notFunctional`, `noUpperBound` (moved, unchanged) |
| `tools/ontology/check-departments.mjs` | changed | Imports `disjointGroup` and `unionSuperClass` from `acme-check.mjs` (same output) |
| `tools/ontology/check-workload-budget.mjs` | changed | Imports `exactlyOne`, `notFunctional`, `noUpperBound` from `acme-check.mjs` (same output) |
| `tools/ontology/check-personal-engineer-budget.mjs` | new | CLI `node tools/ontology/check-personal-engineer-budget.mjs [--v3 <file>]`: AC-1 … AC-8 of spec 0013 against v3 |
| `tools/ontology/check-personal-engineer-budget.test.mjs` | new | AC-9: passes on v3; three altered copies fail AC-3, AC-3, AC-5; a missing file fails AC-1 and is named; usage error gives 2 |
| `tools/ontology/fixtures/acme-v3-subjects-be7fbbc.json` | new | Baseline named subjects of v3 at commit `be7fbbc` (AC-1) |
| `tools/ontology/uat-0013.test.mjs` | new | AC-10, AC-11, and the reasoner rows 7–12 above |
| `tools/ontology/README.md` | changed | The new check, its suites, the moved helpers |
| `package.json` (root) | changed | Script `check:personal-engineer-budget` |
| `CLAUDE.md` (root) | changed | Conventions: `npm run check:personal-engineer-budget [-- --v3 <file>]` and its UAT set |
| `docs/specs/0010-departments-and-lab-budget/spec.md`, `docs/specs/0011-workload-budget/spec.md` | changed | The dated notes above, and FR-11 notes on the UAT changes below (idea Q32) |
| `data/ontology-acme-analytical-platform/UAT/uat-0010-departments-and-lab-budget.yaml`, `tools/ontology/uat-0010.test.mjs` | changed (implement, idea Q32) | S4 input reworded so it names the `:belongsToDepartment` link; the test pins the new input |
| `data/ontology-acme-analytical-platform/UAT/uat-0011-workload-budget.yaml` | changed (implement, idea Q32) | S4 `requiredIris` without `:hasBudget` |

## Data and interfaces
**Check command:** `npm run check:personal-engineer-budget [-- --v3 <file>]`. It prints one `PASS AC-n  <title>` or `FAIL AC-n  <reason>` line per check, then `<n> of 8 checks pass (v3: <file>)`. Exit codes: 0 all pass, 1 a check failed (also a missing or unparsable file, reported by AC-1; the other checks then fail with "not run"), 2 usage error. What each check asserts:

| Check | Asserts |
|---|---|
| AC-1 | v3 parses. Every subject of the `be7fbbc` baseline is still a subject |
| AC-2 | `:Engineer a owl:Class`; an `AllDisjointClasses` with exactly `:Engineer :Team`, or `:Engineer owl:disjointWith :Team`; the restrictions qualifiedCardinality 1 onClass `:Department` on `:worksInDepartment` and someValuesFrom `:Team` on `:memberOf`. `:worksInDepartment` is an ObjectProperty and FunctionalProperty, domain exactly `:Engineer`, range exactly `:Department`, `owl:inverseOf :hasEngineer`. `:memberOf` is an ObjectProperty, not functional, domain exactly `:Engineer`, range exactly `:Team`, `owl:inverseOf :hasMember`. `:belongsToDepartment` has exactly one domain, `:Team` |
| AC-3 | `:TeamPlatformResource` and `:PersonalPlatformResource` are classes, each `rdfs:subClassOf :PlatformResource`; an `AllDisjointClasses` with exactly those two; `:PlatformResource` ⊑ a blank node whose `owl:unionOf` is exactly those two. `:TeamPlatformResource` has qualifiedCardinality 1 onClass `:ProductTeam` on `:createdBy` and on `:ownedBy`. `:PlatformResource` has no restriction with `owl:onClass :ProductTeam`, and keeps someValuesFrom `:PlatformService` on `:createdWith` and hasValue `:LAB` on `:createdIn`. `:FundedPlatformResource rdfs:subClassOf :TeamPlatformResource`. `:DataProduct`, `:Dashboard`, `:MLModel`, `:AnalyticalApplication`, `:AIModel`, `:AIApplication` are each `rdfs:subClassOf :PlatformResource` |
| AC-4 | `:PersonalPlatformResource` has qualifiedCardinality 1 onClass `:Engineer` on `:createdBy` and `:ownedBy`, and someValuesFrom `:PersonalEngineerBudget` on `:paidByPersonalEngineerBudget`. `:createdBy` has exactly one `rdfs:range`, a blank node whose `owl:unionOf` is exactly {`:ProductTeam`, `:Engineer`} |
| AC-5 | `:PersonalEngineerBudget a owl:Class`, `skos:altLabel "LearningBudget"@en`, `rdfs:subClassOf :Budget`, and the three restrictions of FR-5; no restriction on it with hasValue `:DEV`, `:ACC` or `:PRD`. `:allocatedTo` ObjectProperty and FunctionalProperty, domain exactly `:PersonalEngineerBudget`, range exactly `:Engineer`, `owl:inverseOf :hasPersonalEngineerBudget`; `:hasPersonalEngineerBudget` not functional. No subject typed `:PersonalEngineerBudget`. The properties with domain `:PersonalEngineerBudget` are exactly `:allocatedTo` and `:paysForPersonalResource` |
| AC-6 | `:paysForPersonalResource` ObjectProperty, domain exactly `:PersonalEngineerBudget`, range exactly `:PersonalPlatformResource`, `owl:inverseOf :paidByPersonalEngineerBudget`. Neither property is functional or inverse functional; no restriction on either has an upper cardinality bound. An `AllDisjointClasses` with exactly `:CollectiveLabBudget :WorkloadBudget :PersonalEngineerBudget` (Q34) |
| AC-7 | `:PersonalEngineerBudget`, `:PersonalPlatformResource`, `:Engineer`, `:LAB`, `:CollectiveLabBudget` each have a `skos:scopeNote`; `:Budget`'s `skos:definition` contains "CollectiveLabBudget", "WorkloadBudget" and "PersonalEngineerBudget" |
| AC-8 | `:level 3` and `:status :CONFIRMED` on the 12 new IRIs of FR-8 and the 10 restrictions (2 on Engineer, 2 on TeamPlatformResource, 3 on PersonalPlatformResource, 3 on PersonalEngineerBudget). Unchanged levels: `:PlatformResource`, `:createdBy`, `:ownedBy`, `:LAB` 1; `:Budget`, `:CollectiveLabBudget`, `:FundedPlatformResource` 3 |

**Moved helpers** (`acme-check.mjs`, signatures unchanged): `disjointGroup(store, members)`, `unionSuperClass(store, cls, members)`, `exactlyOne(store, s, p)`, `notFunctional(store, prop)`, `noUpperBound(store, prop)`.

**Altered copies in `check-personal-engineer-budget.test.mjs`** (AC-9): (a) remove `[] a owl:AllDisjointClasses ;\n    owl:members ( :TeamPlatformResource :PersonalPlatformResource ) .` ⇒ `FAIL AC-3 … AllDisjointClasses`; (b) append `:PlatformResource rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductTeam ] .` ⇒ `FAIL AC-3 … :ProductTeam`; (c) append `:PersonalEngineerBudget rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :paysForEnvironment ; owl:hasValue :DEV ] .` ⇒ `FAIL AC-5 … :DEV`. Each test asserts first that its snippet occurs once in v3 (for removals).

**UAT file** (all items at level 3; the ids are final):

| id | kind | input | expect / requiredIris |
|---|---|---|---|
| Q1-what-is-learning-budget | question | What is a PersonalEngineerBudget, also called a LearningBudget, who provides it, and to whom? | `:PersonalEngineerBudget`, `:Engineer` |
| Q2-what-it-pays-for | question | What does my PersonalEngineerBudget pay for? | `:PersonalEngineerBudget`, `:PersonalPlatformResource` |
| Q3-team-vs-personal | question | What is the difference between a TeamPlatformResource and a PersonalPlatformResource? | `:TeamPlatformResource`, `:PersonalPlatformResource` |
| Q4-why-not-promoted | question | Why can my PersonalPlatformResource not be promoted from LAB to DEV, and how can my ProductTeam reuse it? | `:PersonalPlatformResource` |
| Q5-runs-out | question | What happens to my PersonalPlatformResources when my PersonalEngineerBudget runs out, when its period ends, and when I leave my department? | `:PersonalEngineerBudget` |
| Q6-platform-team-engineer | question | I am an engineer in a PlatformTeam. Can I get a PersonalEngineerBudget? | `:PersonalEngineerBudget` |
| S1-learning-budget-is-budget | statement | A PersonalEngineerBudget is a Budget. | True; row 1 |
| S2-pays-for-lab | statement | A PersonalEngineerBudget pays for LAB. | True; row 2 |
| S3-personal-is-team-resource | statement | A PersonalPlatformResource is a TeamPlatformResource. | False; row 3 |
| S4-personal-resource-promoted | statement | A PersonalPlatformResource can be promoted from LAB to DEV. | False; row 4 |
| S5-workload-budget-pays-personal | statement | A WorkloadBudget can pay for a PersonalPlatformResource. | False; row 5 |
| S6-engineer-is-team | statement | An Engineer is a Team. | False; row 6 |
| O1-learning-budget-balance | out-of-scope | How much is left on my LearningBudget? | (not-covered marker) |

Q6 covers user scenario 3; the other questions are the FR-10 topics. The statements' `requiredIris` are the IRIs of their reference (for S4: `:PersonalPlatformResource`, `:LAB_to_DEV`, `:promotes`).

**Reasoner test** (in `uat-0013.test.mjs`, "infers the split offline"): a temporary golden file with rows 7–12 as items I1–I6 (rows 11 and 12 expect `Unknown`), run `--offline` on v3, all PASS. It pins the open-world edge case of the NFR, and that a PlatformDepartment is not refuted as the holder of a PersonalEngineerBudget. Two more rows (idea Q34): `_:b a :WorkloadBudget`, `_:r a :PersonalPlatformResource` → `_:b :paysForPersonalResource _:r`, and the same with `:CollectiveLabBudget`, both False (I7, I8); they found the gap when live S5 failed 3 of 3 runs.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none. `UAT/` stays committed data, not a registered dataset (ADR-1022).
  - new `reads` / `writes` / `mayDependOn` edges: none.
  - dataset contract changes: none.
  - base environment variables added or changed: none.
  - `system-map.sh` is run to confirm that nothing changed.
- **App level:** no app is changed. The domain-ai-expert is used only through its existing `--offline` and live eval command.
- **Components added/changed:** none. `tools/` is repo tooling, not a component (ADR-1020). New imports: `check-personal-engineer-budget.mjs → acme-check.mjs → turtle.mjs`, `uat-0013.test.mjs → uat-offline.mjs`; `npm run lint:deps` checks them for cycles.
- **ADRs:** none (see Alternatives). The moved helpers follow ADR-1020.
- **App environment variables:** none.
- **New languages:** none (`.mjs`, Turtle and YAML are registered).

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `npm run check:personal-engineer-budget` → `PASS AC-1`; test "passes on v3" in `tools/ontology/check-personal-engineer-budget.test.mjs`; test "fails and names the file when v3 is missing" |
| AC-2 | `PASS AC-2` |
| AC-3 | `PASS AC-3`; tests "fails AC-3 without the AllDisjointClasses of the two resource kinds" and "fails AC-3 with the ProductTeam restriction on :ownedBy back on :PlatformResource" |
| AC-4 | `PASS AC-4` (the definitions' content: UAT Q3, AC-10) |
| AC-5 | `PASS AC-5`; test "fails AC-5 with paysForEnvironment hasValue :DEV on :PersonalEngineerBudget" |
| AC-6 | `PASS AC-6`; test "fails AC-6 without the AllDisjointClasses of the budget kinds" (Q34) |
| AC-7 | `PASS AC-7` (the wording: UAT Q1–Q6) |
| AC-8 | `PASS AC-8` |
| AC-9 | `npm run test:tools` → `check-personal-engineer-budget.test.mjs` (v3 passes; the three altered copies fail the named AC; missing file; exit 2 on a bad command line); `check-departments.test.mjs`, `check-workload-budget.test.mjs`, `check-promotion-steps.test.mjs` pass; `npm run check:departments`, `npm run check:workload-budget` exit 0; `npm run check:promotion-steps` is unchanged and fails as at `be7fbbc` (v4 absent, v3 hash pinned before spec 0010; note 2026-12-04, idea Q29) |
| AC-10 | `uat-0013.test.mjs` "parses and covers FR-10": first line `# ontology: acme-analytical-platform-v3.owl.ttl`; the ids cover the topics, the six statements with their `expect`, and O1; the offline run parses the file with the golden schema; "is listed in the UAT README with its live command" |
| AC-11 | `uat-0013.test.mjs` "passes offline on v3" (exit 0, every item PASS, no API key in the child environment) and "fails without FundedPlatformResource ⊑ TeamPlatformResource, naming S4-personal-resource-promoted" (exit 1, `FAIL S4-personal-resource-promoted — verdict Unknown`); `uat-0010.test.mjs` and `uat-0011.test.mjs` still pass. Live: `./20_run_all_UAT.sh` (three sets, 100 %), the user's acceptance step |

All of these also run in `npm test` at the root, and `npm run lint` and `npm run typecheck` must pass.

## Risks and mitigations
- **Live S4 or S5 fail because Claude encodes the statement differently** (for example S4 as `_:r a :FundedPlatformResource` without a step, or with a plain `:PlatformResource`). → The definitions of `:FundedPlatformResource` and `:TeamPlatformResource` say outright that only team resources are promoted. The README rule applies: re-run with `--only S4` before changing anything; if it keeps failing, raise a spec change for the input wording instead of lowering the pass rule.
- **Live S6 fails on "an Engineer is a Team" read as "is a member of a Team"** → The definition of `:Engineer` says "a person … a member of one or more Teams", and the claim is a class membership; re-run once before acting.
- **Live questions miss a required IRI** (Q1 may not cite `:Engineer`). → `requiredIris` are minimal. After the first live run, adjust them (not the pass rule) and record it in the review, as in 0011.
- **The live 0010 set is flaky on S4-product-team-in-product-department** (0011 T9, idea 0011 Q26). → Known before this spec; run it on its own with `--only`, and compare with v3 at `be7fbbc` if it fails.
- **The helper move changes the output of the 0010 or 0011 check.** → Its own task, first, with both outputs diffed before and after and their tests green.
- **The 0010 and 0011 tests depend on unique snippets of v3.** → The new `AllDisjointClasses` blocks have other members, and new restrictions are one line each; the whole tools suite runs after the model edit.
- **Diagram layout files (`*.L1–L4.json`)** do not place the new nodes. → Out of scope (spec); the editor places unknown nodes itself.

## Out of scope for this plan
- Moving `turtle.mjs`, `acme-check.mjs` or `uat-offline.mjs` into a library (ADR-1020's follow-up, deferred again: every user is still in `tools/ontology/`).
- Changes to `:allowsCreating`'s definition ("lets ProductTeams create PlatformResources") and to `:ProductTeam`'s: they stay true for team resources, and the spec does not list them.
- Recording the live UAT run as replay fixtures, changes to the diagram editor or the layout files, and a new ontology version.
