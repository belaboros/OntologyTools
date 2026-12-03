# 0005 · Model promotion of PlatformResources between environments as steps

- **Status:** done
- **Scope:** system
- **Captured:** 2026-11-30
- **Spec:** [spec 0005](../specs/0005-environment-promotion-steps/spec.md), [plan](../specs/0005-environment-promotion-steps/plan.md)

## Original idea

2026-11-30, the request that started it:

> Let's extend /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools/data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl
>
> PlatformResources can be promoted from LAB environment to higher environments:
> This is the process of productionization.
>
> LAB -> review & approval 1 -> DEV
> DEV -> review & approval 2 -> ACC
> ACC -> review & approval 3 -> PRD
>
> What are the options to represent this in the ontology?

2026-11-30, after seeing the options drawn as diagrams:

> I like  Option 2, because it expresses visually the process.

2026-11-30, the idea:

> IDEA: option 2 with the details you proposed.

Context: "Option 2" is the reified promotion step Claude proposed (Q&A log Q1, Q4). The details as proposed, for the record (the spec decides the final form):

```turtle
:PromotionStep     a owl:Class .
:ReviewAndApproval a owl:Class .
:fromEnvironment  a owl:ObjectProperty , owl:FunctionalProperty ; rdfs:domain :PromotionStep .
:toEnvironment    a owl:ObjectProperty , owl:FunctionalProperty ; rdfs:domain :PromotionStep .
:requiresApproval a owl:ObjectProperty ; rdfs:domain :PromotionStep ; rdfs:range :ReviewAndApproval .

:LAB_to_DEV a :PromotionStep ; :fromEnvironment :LAB ; :toEnvironment :DEV ; :requiresApproval :Approval1 .
:DEV_to_ACC a :PromotionStep ; :fromEnvironment :DEV ; :toEnvironment :ACC ; :requiresApproval :Approval2 .
:ACC_to_PRD a :PromotionStep ; :fromEnvironment :ACC ; :toEnvironment :PRD ; :requiresApproval :Approval3 .
:Approval1 , :Approval2 , :Approval3 a :ReviewAndApproval .
```

Also proposed alongside it:
- `:deployedIn` from Option 4 (where each resource is now), recommended together with Option 2.
- Two fixes to the current file: an `:Environment` class for `:LAB`, `:DEV`, `:ACC` and `:PRD`, which are typed only as `owl:Thing` today (it would give `fromEnvironment` and `toEnvironment` a range); and the label of `:environmentOf`, which reads "part of".
- The named "productionization" process (`:Productionization a :Process`, `:hasStep ⊑ :hasPart`, `:nextStep`) belongs with this model. How it is drawn is idea [0006](0006-draw-containers-from-annotation.md).

Identity of a promoted resource (Q2, Q5): ignored at level 1, where a resource is simply one individual. Separate deployments per environment (for example, each PlatformResource has deployments) may come later as level-3 detail; postponed.

Diagrams of the options: [docs/research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md](../research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md).

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->

### 2026-11-30 · idea · Q1
**Asked by:** user
**Q:** What are the options to represent this in the ontology?
**Options offered:** free text
**A:** Claude offered four options: (1) order the environments with `:promotesTo` ⊑ transitive `:precedes`; (2) a reified `:PromotionStep` per step with `:fromEnvironment`, `:toEnvironment` and `:requiresApproval` to a `:ReviewAndApproval` (recommended, with `:deployedIn`); (3) a `:Promotion` event per real promotion, PROV-O style, for an audit trail; (4) `:deployedIn` on each resource plus defined classes such as `:ProductionResource` (OWL cannot enforce the order; SHACL or SPARQL would be needed). It also raised the identity question (same individual or separate deployment) and the two fixes listed above.
**Effect:** none yet.

### 2026-11-30 · idea · Q2
**Asked by:** Claude
**Q:** [Claude] Which option or combination should I add to `acme-analytical-platform-v3.owl.ttl`? Also, should a promoted resource stay the same individual, or become a separate deployment?
**Options offered:** free text (Options 1–4 or a combination; same individual or separate deployment)
**A:** The user answered with a question instead (Q3). The identity question is still open.
**Effect:** none.

### 2026-11-30 · idea · Q3
**Asked by:** user
**Q:** Can you show me these alternatives visually in one-one diagram?
**Options offered:** free text
**A:** Claude published a page with one diagram per option, using the same notation throughout (grey = already in v3, teal = added, dashed = inferred), plus trade-offs and Turtle for each.
**Effect:** none.

### 2026-11-30 · idea · Q4
**Asked by:** Claude
**Q:** [Claude] Which option or combination should I add to `acme-analytical-platform-v3.owl.ttl`?
**Options offered:** free text (Options 1–4 or a combination)
**A:** I like  Option 2, because it expresses visually the process.
**Effect:** Option 2 chosen; led to idea 0006 (how to name and draw the process) and this idea.

### 2026-11-30 · idea · Q5
**Asked by:** Claude
**Q:** [Claude] (open since Q2) Should a promoted resource stay the same individual in every environment, or become a separate deployment?
**Options offered:** same individual; separate deployment
**A:** One question is still open: whether a promoted resource stays the same individual in every environment or becomes a separate deployment.

At level-1: let's neglect this question.

At level-3: we may introduce extra details
e.g.: each PlatformResource has deployments
let's potpone this.
**Effect:** Out of scope for the level-1 model of this idea. Deployments per environment are noted as possible level-3 detail, postponed.

### 2026-11-30 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] Scope: I propose `system`. The change is only to the ontology data file, no app code changes, and the spec goes in docs/specs/0005-…/. The diagram editor just opens the new file as it does today. Agree?
**Options offered:** System (Recommended); ontology-diagram-editor
**A:** System (Recommended)
**Effect:** Scope `system`; spec at `docs/specs/0005-environment-promotion-steps/spec.md`. Only the ontology data changes.

### 2026-11-30 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] Where should the new model go? The folder has v1, v2 and v3, one file per change.
**Options offered:** New v4 file (Recommended); Edit v3 in place
**A:** New v4 file (Recommended)
**Effect:** The model goes into a new `acme-analytical-platform-v4.owl.ttl`, built from v3; v3 is left unchanged.

### 2026-11-30 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Option 2 (PromotionStep, ReviewAndApproval, fromEnvironment, toEnvironment, requiresApproval, the three steps and three approvals) is always included. Which of the proposed extras should this spec also include?
**Options offered:** Environment class + label fix; Productionization process; :deployedIn (multi-select)
**A:** Environment class + label fix, Productionization process
**Effect:** In scope: the `:Environment` class, the `:environmentOf` label fix, and the process (`:Process`, `:Productionization`, `:hasStep ⊑ :hasPart`, `:nextStep`). `:deployedIn` is a non-goal.

### 2026-11-30 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] Which visibility level and status should the new elements get?
**Options offered:** Level 1, DRAFT (Recommended); Core level 1, ordering level 2; Decide per element in /plan
**A:** Let everything here be level 2
**Effect:** Every new element gets `:level 2`. Status asked next (Q10).

### 2026-11-30 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] Which status should the new elements get? (All get :level 2.)
**Options offered:** DRAFT (Recommended); CONFIRMED
**A:** CONFIRMED
**Effect:** Every new element gets `:status :CONFIRMED`.

### 2026-11-30 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] How should :nextStep between the steps be given? The diagram editor doesn't reason, so it draws only what is stated.
**Options offered:** Stated only (Recommended); Stated + chain axiom; Chain axiom only
**A:** Stated + chain axiom
**Effect:** The two `:nextStep` triples are stated, and `:nextStep` also gets `owl:propertyChainAxiom ( :toEnvironment [ owl:inverseOf :fromEnvironment ] )`.

### 2026-11-30 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] How should we check the new file? No RDF tools are installed (no riot, rdflib or pyshacl); N3.js is already installed for the editor.
**Options offered:** Node check script (Recommended); Open in the editor; Both
**A:** Node check script (Recommended)
**Effect:** Acceptance criteria are checked by one js-ts script using N3.js, run as a single command.

### 2026-11-30 · spec · Q13
**Asked by:** Claude
**Q:** [spec · clarifying question] data/ontology-acme-analytical-platform/ is not in git yet (the repo is public). Should v4 (and the folder) be committed when this is implemented?
**Options offered:** Commit the folder (Recommended); Keep it out of git; Decide later
**A:** I will add extra details later and commit it to git.
**Effect:** Committing the folder is not part of this spec; the user commits it later. The check script must work on the local, uncommitted files.

### 2026-11-30 · spec · Q14
**Asked by:** Claude
**Q:** [spec · design approval] Approve spec 0005 (docs/specs/0005-environment-promotion-steps/spec.md)? Scope: system, data only, no app changes. A new v4 file (v3 unchanged, SHA-256 recorded) adds: an :Environment class for LAB/DEV/ACC/PRD and the label fix "environment of"; :PromotionStep and :ReviewAndApproval with :fromEnvironment/:toEnvironment (functional) and :requiresApproval; the three steps with Approval1–3; :Process and :Productionization with :hasStep ⊑ :hasPart; :nextStep stated twice and also defined by a property chain. Every new element gets :level 2, :status :CONFIRMED, an English label and definition. One js-ts check script (N3.js) verifies all of it, including that nothing from v3 was lost, and fails on altered copies. Non-goals: deployments, :deployedIn, promotion records, the frame drawing (idea 0006), committing the folder. Open questions: none (label and definition wording left to /plan).
**Options offered:** Approve; Change something
**A:** Approve
**Effect:** Spec 0005 approved; idea set to `specified`.

### 2026-11-30 · plan · Q15
**Asked by:** Claude
**Q:** [plan · plan approval] Approve plan 0005 (docs/specs/0005-environment-promotion-steps/plan.md + tasks.md)? Summary: v4 = byte copy of v3 + the :environmentOf label fix + `, :Environment` on LAB/DEV/ACC/PRD + one appended 'Productionization' section (all wording is in the plan). The check is tools/ontology/check-promotion-steps.mjs (N3.js, one function per AC-1…AC-8, PASS/FAIL lines), run as `npm run check:promotion-steps`. It compares blank nodes by structural signature for AC-2. Its node:test suite (AC-9) joins root `npm test` and skips when v4 is missing, because the data folder is git-ignored and absent in CI. n3 becomes a root devDependency. There is a new root ADR-0020 for this tooling choice. No app or components.json changes.
**Options offered:** Approve; Change something
**A:** Approve
**Effect:** Plan 0005 approved; idea set to `planned`.

### 2026-11-30 · review · Q16
**Asked by:** Claude
**Q:** [review-spec · fix decision] The review found that data/ontology-acme-analytical-platform/ is only untracked, not git-ignored (ADR-0016: data is committed by default; Q13 only said the user commits it later), while ADR-0020, plan 0005, tools/ontology/README.md and the test's skip message call it "git-ignored", and a commit-everything step would publish the folder. How should this be resolved?
**Options offered:** Ignore it for now (Recommended); Leave it untracked; Commit it now
**A:** Ignore it for now
**Effect:** `/data/ontology-acme-analytical-platform/` added to the shared-data section of the root `.gitignore`, with a comment naming Q13 and Q16; the user removes the line when committing the folder. The "git-ignored" wording in ADR-0020, the plan, the README and the test is now true and stays unchanged.

### 2026-11-30 · review · Q17
**Asked by:** Claude
**Q:** [review-spec · fix decision] ADR-0020 was written and accepted in this session and never committed. If its "git-ignored" wording needs correcting, should it be edited in place or superseded by ADR-0021 (root rule 5)?
**Options offered:** Edit it in place (Recommended); Supersede with ADR-0021
**A:** Edit it in place
**Effect:** No edit needed after Q16, because the wording is now true. ADR-0020 stays as written.

### 2026-12-01 · follow-up · Q18
**Asked by:** Claude
**Q:** [commit-merge-push · pre-commit failure] The commit was blocked by the pre-commit tests: the local ACME v4 file was edited (its SHA-256 changed, and `:PromotionStep` / `:ReviewAndApproval` now have `:level 3`), so `check-promotion-steps` fails AC-8 (expected exactly level 2); v5 no longer matches the editor's fixture (spec 0006 AC-14). How should I proceed?
**Options offered:** Stop; I'll look first · Edits intended: update · Commit code only
**A:** Remove AC-8 from spec-0005. I should be able to edit the ontology files.
**Effect:** AC-8 removed from spec 0005 and its check and test; AC-9's altered copy with a changed `:level` dropped.

### 2026-12-01 · follow-up · Q19
**Asked by:** Claude
**Q:** [bb-git-workflow:commit-merge-push · secret/local-file check] The .gitignore change stops ignoring data/ontology-acme-analytical-platform/ (v1/v2 .owl.ttl plus L1–L4 layout JSON) and ignores data/ontology-example instead. That would publish the ACME data in this public repo. What should I do with it?
**Options offered:** Leave it out · Commit it · Revert .gitignore
**A:** Commit it
**Effect:** The folder is committed with the rest of the change (this is the removal of the `.gitignore` line Q16 anticipated).

### 2026-12-02 · follow-up · Q20
**Asked by:** Claude
**Q:** [Claude] Removing `owl:NamedIndividual` from `:LAB_to_DEV`, `:DEV_to_ACC`, `:ACC_to_PRD` (and `:Approval1`–`3`) in v2 does not make them classes: `a :PromotionStep` and their property values still make them individuals. Should I turn them into subclasses with restrictions in v2, including `:Approval1`–`3` and `:Productionization`?
**Options offered:** Apply the restriction version (Recommended); Punning (also declare them `owl:Class`); Leave as is
**A:** Keep v1 as it is. In v2 turn the three steps and the three approvals into classes. Instances will be made per PlatformResource (e.g. `LAB_to_DEV_a_DataProduct`). A reasoner should point out wrong steps, e.g. a DataProduct created directly in PRD, or a promotion straight from DEV to PRD.
**Effect:** v2 edited by hand (Q18): steps and approvals are subclasses of `:PromotionStep` / `:ReviewAndApproval` with `hasValue`, `some` and `only` restrictions; covering and disjointness axioms; `:Productionization` became a class; new `:promotes` property; `:createdIn` made functional with range `:Environment`.

### 2026-12-02 · follow-up · Q21
**Asked by:** Claude
**Q:** [Claude] Each step class in v2 draws two arrows to its approval (`requiresApproval some` and `requiresApproval only`). Only `only` lets a reasoner catch a wrong approval; `some` never flags a missing one, because OWL assumes it may exist unstated. Should the three `requiresApproval some` restrictions be removed?
**Options offered:** Remove them (Recommended); Keep both
**A:** Let's delete the 3 "some" restriction arrows to the approvals.
**Effect:** The three `requiresApproval some :ApprovalN` restrictions removed from `:LAB_to_DEV`, `:DEV_to_ACC` and `:ACC_to_PRD` in v2; the `only` restrictions stay.

### 2026-12-03 · follow-up · Q22
**Asked by:** User
**Q:** What are the official ways to declare a synonym in an ontology? I want to add "go live" as a synonym for productionization.
**A:** `skos:altLabel` (alternative name; the main name stays `rdfs:label`/`skos:prefLabel`), `skos:hiddenLabel` (matched by search, never shown), the OBO `oboInOwl:has{Exact,Narrow,Broad,Related}Synonym` family, and `owl:equivalentClass`/`owl:sameAs` only for two distinct IRIs. Recommended `skos:altLabel`, as v3 already uses SKOS.
**Effect:** v3 `:Productionization` got `skos:altLabel "go live"@en, "go-live"@en` and `skos:hiddenLabel "golive"@en` (the latter two at the user's request).

### 2026-12-03 · follow-up · Q23
**Asked by:** Claude
**Q:** [Claude] The v3 ontology file is not tracked yet, so committing the synonym labels commits the whole v3 file; the working tree also holds other uncommitted work (domain-ai-expert app, ADR-0021, idea 0008, architecture docs, sessions, v3 L1–L4 JSON). You're on main. What should the commit include?
**Options offered:** v3 .ttl only (Recommended); v3 .ttl + its L1–L4 JSON; Everything
**A:** Everything
**Effect:** All working-tree changes committed together.
