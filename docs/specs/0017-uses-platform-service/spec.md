# Spec 0017 · Show which PlatformServices ProductTeams and Engineers use

- **Status:** implemented
- **Scope:** system (the ACME ontology in `data/ontology-acme-analytical-platform-v4.0/`, its UATs and reasoner checks, and one automated test; no app code changes)
- **Idea:** [0017-uses-platform-service](../../ideas/0017-uses-platform-service.md)
- **Last updated:** 2026-12-07

## Problem
A ProductTeam builds PlatformResources with PlatformServices. The [ACME ontology](../../../data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl) says this only indirectly: a PlatformResource is created by a ProductTeam or an Engineer, and created with a PlatformService. No arrow goes from the users of the platform to its services. A newcomer looking at the level 1 diagram cannot see who the services are for, and the direct statement is only in definition texts, which a reasoner ignores.

## Goals
- The diagram shows directly that ProductTeams use PlatformServices (from level 1) and that Engineers do too (from level 3).
- The new relation agrees with the existing ones: whoever creates a PlatformResource with a PlatformService is inferred to use that service.

## Non-goals
- Stating who is allowed to use a service, or that every ProductTeam or Engineer uses at least one.
- Inferring that an Engineer uses the services of the teams they are a member of (idea Q4).
- A named inverse such as "used by" (idea Q7).
- PlatformTeams as users of PlatformServices (idea Q3).
- Data about real teams, engineers or services.
- Changing the layout files `ontology.owl.ttl.L1.json` to `L4.json`. The user places the new arrows in the editor and saves them (idea Q9).
- A new ontology version or directory name (idea Q5), a new npm command (idea Q8), or any change to app code.

## Users and scenarios
1. As a newcomer reading the level 1 diagram, I want an arrow from ProductTeam to PlatformService, so that I see who the services are for.
2. As an expert reading the level 3 diagram, I want to see that an Engineer can use PlatformServices too.
3. As a user of the domain-ai-expert, I want to ask who uses PlatformServices and get an answer that cites this relation.

## Functional requirements
| ID   | Requirement | Priority (must/should/could) |
|------|-------------|------------------------------|
| FR-1 | **The relation.** The ontology has one object property `:usesPlatformService`, labelled "uses platform service". Its domain is the union of exactly `:ProductTeam` and `:Engineer`, and its range is `:PlatformService`. It has `:level 1` and `:status :CONFIRMED`. | must |
| FR-2 | **Creating implies using.** If a ProductTeam or an Engineer creates a PlatformResource, and that resource is created with a PlatformService, then a reasoner infers that the ProductTeam or Engineer uses that service. | must |
| FR-3 | **Meaning.** The property's `skos:definition` says that a ProductTeam or an Engineer uses a PlatformService to create, manage or use PlatformResources, and that creating a resource with a service is one way of using it. Other use can be stated directly. | must |
| FR-4 | **Matching definitions.** The definitions of `:PlatformService` and `:allowsCreating` name Engineers as well as ProductTeams. | must |
| FR-5 | **Nothing else changes.** Apart from FR-1 to FR-4, every statement in the ontology is kept and none is added. The ontology stays within OWL 2 DL. | must |
| FR-6 | **Arrows.** The editor, unchanged, draws `ProductTeam → uses platform service → PlatformService` at levels 1 to 4, and `Engineer → uses platform service → PlatformService` at levels 3 and 4 only. An automated test checks this on the committed ontology. | must |
| FR-7 | **UAT set.** `UAT/uat-0017-uses-platform-service.yaml` is added and listed in the UAT README. It has a question about who uses PlatformServices and what for, and these statements: "A ProductTeam that creates a PlatformResource with a PlatformService uses that PlatformService" (True), the same for an Engineer (True), and "A PlatformTeam uses a PlatformService" (False). It also has one out-of-scope item about which services a particular real team uses. | must |
| FR-8 | **Reasoner checks.** Offline checks in `reasoner/` cover that an Engineer who is a member of a ProductTeam is not inferred to use that team's services, and that a ProductTeam is not inferred to use a service without further facts (both Unknown). A mutation shows that the two True statements of FR-7 depend on the inference of FR-2. | must |

## Apps and shared data affected
- **Data:** in `data/ontology-acme-analytical-platform-v4.0/`, `ontology.owl.ttl` is edited in place, a UAT file and a README row are added in `UAT/`, and checks are added in `reasoner/`. The directory is not a registered dataset and has no contract (ADR-1022).
- **Tests:** one new test for FR-6. `/plan` decides where it lives.
- **Not affected:** app code, libraries, contracts, base environment variables. The ontology-diagram-editor and the domain-ai-expert are only used as they are.

## Non-functional requirements
The automated checks run offline and cost nothing. The live UAT costs money and runs only when the user starts it.

## Acceptance criteria
- [x] AC-1 (FR-1): Given the ontology, when it is parsed, then `:usesPlatformService` is an object property with the label "uses platform service", exactly one domain (a union of exactly `:ProductTeam` and `:Engineer`), exactly one range (`:PlatformService`), `:level 1` and `:status :CONFIRMED`.
- [x] AC-2 (FR-2): Given a ProductTeam that creates a resource created with service S, when the statement "the team uses S" is checked offline, then the verdict is True. The same holds for an Engineer.
- [x] AC-3 (FR-3, FR-4): The `skos:definition` of each of `:usesPlatformService`, `:PlatformService` and `:allowsCreating` mentions both "ProductTeam" and "Engineer", and the one of `:usesPlatformService` also mentions "create", "manage" and "use".
- [x] AC-4 (FR-5): Given the ontology at commit `0a62f8d` and the new one, when their parsed statements are compared, then the only differences are the statements that describe `:usesPlatformService` and the two changed definitions. `:usesPlatformService` is not functional, inverse-functional, irreflexive, asymmetric or disjoint with another property, and is in no cardinality restriction.
- [x] AC-5 (FR-6): Given the committed ontology, when the editor's graph is built for each level, then the arrows of `:usesPlatformService` are exactly `ProductTeam → PlatformService` at levels 1 and 2, and exactly that one and `Engineer → PlatformService` at levels 3 and 4.
- [x] AC-6 (FR-7): `./20_run_all_UAT.sh --offline data/ontology-acme-analytical-platform-v4.0` passes, including every item of FR-7, and the new file is listed in the UAT README.
- [x] AC-7 (FR-8): `npm test` passes with the new reasoner checks. On a copy of the ontology without the inference of FR-2, the two True statements of FR-7 fail.
- [x] AC-8 (FR-5): The UAT sets of specs 0010, 0011 and 0013 are unchanged and pass offline, and `npm run check:departments`, `check:workload-budget` and `check:personal-engineer-budget` pass.

The live run of the UAT sets against Claude, where every item must pass, is the user's acceptance step.

## Edge cases and failure modes
- **An Engineer in a PlatformTeam** can use PlatformServices as an Engineer. Only the PlatformTeam itself cannot.
- **A PlatformTeam stated to use a service** is a contradiction: the domain makes it a ProductTeam or an Engineer, and it is disjoint from both.
- **Something of unknown kind stated to use a service** is a ProductTeam or an Engineer, but nothing says which.
- **A ProductTeam that uses a service without creating a resource with it** can be stated directly. It does not follow that the team created anything.
- **A saved layout without the new arrows** still opens: the editor adds them and keeps the saved positions (spec [0016](../../../apps/ontology-diagram-editor/docs/specs/0016-draw-union-domains-and-ranges/spec.md) FR-7).

## Open questions
None.
