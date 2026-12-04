# 0011 · WorkloadBudget: per-period budget to run PlatformResources in DEV, ACC and PRD (and optionally LAB)

- **Status:** in-progress
- **Scope:** system (the ACME ontology v3 and its UAT folder in `data/ontology-acme-analytical-platform/`, repo tooling in `tools/ontology/`)
- **Captured:** 2026-12-04
- **Spec:** [0011-workload-budget](../specs/0011-workload-budget/spec.md) · **Plan:** [plan](../specs/0011-workload-budget/plan.md)

## Original idea

2026-12-04, the request that started it:

> Let's introduce a new concept: WorkloadBudget:
> - WorkloadBudget is mandatory to run any PlatformResource in DEV, ACC, PRD environments.
> - WorkloadBudget can also be used to run a PlatformResource in the LAB environment. e.g.: if needs to use more compute storage which does not fit into the CollectiveLabBudget.
> - WorkloadBudget is a class. Each PlatformResource instance has its own WorkloadBudget instance
> - The WorkloadBudget has a startDate and endDate and new budget is allocated by the department regularly
> - The WorkloadBudget can also be adjusted the costs of operating the PlatformResource increase/decrase
>
> Create a proposal how to extend the /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools/data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl
>
> Let me know if there are multiple alternatives.

2026-12-04, the decisions after Claude's first proposal (see Q&A log Q1–Q9):

> ":paysForResource is a new property from WorkloadBudget to PlatformResource, with the inverse :hasWorkloadBudget. Each WorkloadBudget pays for exactly one PlatformResource, so no two resources share a budget instance."
>
> One WorkloadBudget may pay for multiple PlatformResources.
> Let's change the statement above.
>
> Keep the validFrom/validTo field names.
> Decision 1: let's use the A approach: "A new WorkloadBudget instance for each period (recommended)"
>
> Decision 2: Let's use b approach and tie the WorkloadBudget to the LAB_to_DEV / Approval1 step.
>
> How can we modell this hard rules?
> Running an application in DEV, ACC or PRD environments requires a WorkloadBudget instance for a given period of time.
>
>
> Open questions:
> 1. B
> 2. b
> 3. One WorkloadBudget covers all the environments of a PlatformResource.
> 4. WorkLoadBudgets typically have quarter periods. But departments may decide to use shorter/longer periods per case.
> 5. The WorlkloadBudget is used first.
> 6. When WorkloadBudget runs out, there is a hard stop for its PlatformResource automatically enforced by policy/automation.
> NOTE: the finops monitoring/alerting warns multiple times before the hard stop.
>
> 7. Yes, it is the same department.

2026-12-04, the answers to Claude's follow-up questions (see Q&A log Q11–Q13):

> Answer 1: one workloadBudget per each period.
>
> Answer 2: If WorkloadBudget drops to 0 the application is stopped automatically.
> Technical info:
>  - apps are stopped based on labels.
>  - the team may ask for manual approval to fall back to the CollectiveLabBudget
>  - or technically remove the PlatforResource label and keep on running in the LAB environment
> But those are neglectable technical edge cases.

### Context, for the record (the spec decides the final form)

Nothing has been written to `acme-analytical-platform-v3.owl.ttl` yet. Claude's proposal as it stood after the last answer:

- `:WorkloadBudget` is a sub-class of `:Budget`. It is held by exactly one `:ProductDepartment` (`:budgetOf`), pays for one or more PlatformResources (`:paysForResource`, inverse `:hasWorkloadBudget`) and covers every environment of those resources (`:paysForEnvironment` LAB, DEV, ACC, PRD). Level 3, DRAFT.
- One WorkloadBudget instance per period. `:validFrom` / `:validTo` keep their names; their domain widens from `:CollectiveLabBudget` to `:Budget`, and the quarter detail moves into the CollectiveLabBudget scopeNote.
- The hard rule is tied to promotion: a named class `:FundedPlatformResource` (≡ PlatformResource ⊓ hasWorkloadBudget some WorkloadBudget), with `:LAB_to_DEV` ⊑ `:promotes only :FundedPlatformResource`, and `:Approval1` ⊑ `:approvesWorkloadBudget some :WorkloadBudget`.
- What OWL cannot express goes into a check script: the budget's department equals the department of the team that owns the resource, at most one budget per resource per period, `validFrom` ≤ `validTo`. "Valid budget today" and the hard stop are `skos:scopeNote` text, enforced at runtime by policy and automation, not by the ontology.
- In LAB, a resource with a WorkloadBudget is paid from it, not from the CollectiveLabBudget; at 0 it is stopped. The `:LAB` and `:CollectiveLabBudget` scopeNotes get the exception "that are not paid by a WorkloadBudget". `:Budget`'s definition lists both kinds.

Proposed WorkloadBudget scopeNote:

> The ProductDepartment allocates a new WorkloadBudget for each period, typically a quarter; it may choose a shorter or longer period. It can adjust the budget when the costs of operating its PlatformResources increase or decrease. The PlatformResources it pays for are owned by ProductTeams of the same ProductDepartment. Each PlatformResource has at most one WorkloadBudget per period. A PlatformResource can run in DEV, ACC or PRD only while it has a WorkloadBudget for the current period. In LAB, a PlatformResource that has a WorkloadBudget is paid from it instead of from the CollectiveLabBudget. A balance of 0 is a hard stop: policy and automation stop its PlatformResources in every environment, after FinOps monitoring has warned several times.

## Q&A log

### 2026-12-04 · idea · Q1
**Asked by:** user
**Q:** Let me know if there are multiple alternatives.
**Options offered:** n/a
**A:** Claude proposed a shared core (`:WorkloadBudget` ⊑ `:Budget`, `:paysForResource` / `:hasWorkloadBudget`, reuse `:validFrom` / `:validTo`, link from Approval1) and two decisions with alternatives. Decision 1, how budgets repeat: A) a new WorkloadBudget instance per period (recommended), B) one WorkloadBudget per resource for life with `:BudgetAllocation` and `:BudgetAdjustment` classes. Decision 2, how to express "mandatory in DEV/ACC/PRD": a) a new `:runsIn` property and a defined class (recommended), b) tie it to the promotion LAB_to_DEV / Approval1. Noted the open-world caveat: a missing budget is inferred, not flagged.
**Effect:** none yet; led to Q2–Q8.

### 2026-12-04 · idea · Q2
**Asked by:** Claude
**Q:** [Claude] Which do you prefer for budget periods: A (a new budget instance per period) or B (one budget per resource, plus allocation and adjustment classes)?
**Options offered:** A, B
**A:** "Decision 1: let's use the A approach" and, in the list of answers, "1. B" (contradictory; resolved in Q11).
**Effect:** see Q11.

### 2026-12-04 · idea · Q3
**Asked by:** Claude
**Q:** [Claude] Which do you prefer for the "required in DEV/ACC/PRD" rule: a (a new `runsIn` property) or b (tied to promotion only)?
**Options offered:** a, b
**A:** "Decision 2: Let's use b approach and tie the WorkloadBudget to the LAB_to_DEV / Approval1 step." and "2. b"
**Effect:** no `:runsIn`; the rule is an axiom on `:LAB_to_DEV` and `:Approval1`, renewal per period is text only.

### 2026-12-04 · idea · Q4
**Asked by:** Claude
**Q:** [Claude] Does one WorkloadBudget cover all of a resource's environments, or is there one per environment?
**Options offered:** free text
**A:** "3. One WorkloadBudget covers all the environments of a PlatformResource."
**Effect:** `:WorkloadBudget` has `:paysForEnvironment` value LAB, DEV, ACC and PRD.

### 2026-12-04 · idea · Q5
**Asked by:** Claude
**Q:** [Claude] How long is a period: quarterly, like the CollectiveLabBudget, or freely set by the department?
**Options offered:** free text
**A:** "4. WorkLoadBudgets typically have quarter periods. But departments may decide to use shorter/longer periods per case."
**Effect:** no fixed period in axioms; scopeNote says "typically a quarter"; `:validFrom` / `:validTo` become generic.

### 2026-12-04 · idea · Q6
**Asked by:** Claude
**Q:** [Claude] In LAB, which budget is spent first? And when the CollectiveLabBudget hits 0 but the WorkloadBudget still has money, does the resource keep running?
**Options offered:** free text
**A:** "5. The WorlkloadBudget is used first."
**Effect:** led to Q12 on what happens when the WorkloadBudget runs out in LAB.

### 2026-12-04 · idea · Q7
**Asked by:** Claude
**Q:** [Claude] What happens when a WorkloadBudget runs out in PRD: a hard stop like in LAB, or something softer?
**Options offered:** hard stop, something softer
**A:** "6. When WorkloadBudget runs out, there is a hard stop for its PlatformResource automatically enforced by policy/automation. NOTE: the finops monitoring/alerting warns multiple times before the hard stop."
**Effect:** hard stop and FinOps warnings stated in the WorkloadBudget scopeNote; enforcement stays outside the ontology.

### 2026-12-04 · idea · Q8
**Asked by:** Claude
**Q:** [Claude] Must the department that holds the WorkloadBudget be the department of the resource's owning ProductTeam?
**Options offered:** free text
**A:** "7. Yes, it is the same department."
**Effect:** a check-script rule (OWL 2 DL cannot state it: a property chain into `:budgetOf` would make it non-simple, and it is used in cardinality restrictions).

### 2026-12-04 · idea · Q9
**Asked by:** user
**Q:** How can we modell this hard rules? Running an application in DEV, ACC or PRD environments requires a WorkloadBudget instance for a given period of time.
**Options offered:** n/a
**A:** Split it in three: OWL axioms for the structure (`:LAB_to_DEV` promotes only `:FundedPlatformResource`; `:Approval1` approves some WorkloadBudget); a check script for what OWL 2 DL cannot say (same department, at most one budget per period, `validFrom` ≤ `validTo`); a `skos:scopeNote` for the time-bound rule and the hard stop, enforced by policy and automation. SWRL date built-ins and SHACL were not recommended: the repo tooling does not support them and budget instances are not in the ontology.
**Effect:** the modelling approach in the Context section.

### 2026-12-04 · idea · Q10
**Asked by:** user
**Q:** (correction) "One WorkloadBudget may pay for multiple PlatformResources."
**Options offered:** n/a
**A:** Claude changed `:paysForResource` to "one or more" (`someValuesFrom :PlatformResource`, no upper cardinality).
**Effect:** `:FundedPlatformResource` and the scopeNote say "its PlatformResources".

### 2026-12-04 · idea · Q11
**Asked by:** Claude
**Q:** [Claude] For periods you chose A in "Decision 1" (a new WorkloadBudget each period), but your answer to open question 1 is "B" (one budget per resource, plus allocation and adjustment classes). Which one should I use?
**Options offered:** A, B
**A:** "Answer 1: one workloadBudget per each period."
**Effect:** option A confirmed.

### 2026-12-04 · idea · Q12
**Asked by:** Claude
**Q:** [Claude] In LAB the WorkloadBudget is spent first. When it runs out there, is that a hard stop for the resource, or does the resource fall back to the department's CollectiveLabBudget?
**Options offered:** hard stop, fall back to the CollectiveLabBudget
**A:** "Answer 2: If WorkloadBudget drops to 0 the application is stopped automatically." Technical edge cases, called negligible by the user: apps are stopped based on labels; the team may ask for manual approval to fall back to the CollectiveLabBudget, or remove the PlatformResource label and keep running in LAB.
**Effect:** a resource with a WorkloadBudget is paid only from it in LAB; the CollectiveLabBudget hard stop applies to resources not paid by a WorkloadBudget. Edge cases are kept out of the ontology.

### 2026-12-04 · idea · Q13
**Asked by:** Claude
**Q:** [Claude] Can a PlatformResource have more than one WorkloadBudget in the same period? I assumed not: at most one valid at a time.
**Options offered:** free text
**A:** _not answered yet_; Claude assumed at most one per period. To confirm in `/spec`.
**Effect:** none until confirmed.

### 2026-12-04 · spec · Q14
**Asked by:** Claude
**Q:** **[spec · clarifying question]** Scope: like spec 0010, this edits acme-analytical-platform-v3.owl.ttl in place, adds a structural check in tools/ontology/ (part of npm test) and a UAT set uat-0011 run through the domain-ai-expert eval command, with no change to any app's code. Is the scope 'system' on those terms?
**Options offered:** System, as 0010 (Recommended) · System, no UAT set · New ontology version v4
**A:** "System, as 0010 (Recommended)"
**Effect:** scope `system`; v3 edited in place; new check in `tools/ontology/`; UAT set `uat-0011` beside v3; no app code changes.

### 2026-12-04 · spec · Q15
**Asked by:** Claude
**Q:** **[spec · clarifying question]** Open from Q13: can a PlatformResource have more than one WorkloadBudget in the same period? (Answer 1 said 'one WorkloadBudget per each period'.)
**Options offered:** At most one per period (Recommended) · Several allowed
**A:** "At most one per period (Recommended)"
**Effect:** resolves Q13: a PlatformResource has at most one WorkloadBudget per period; stated in the scopeNote.

### 2026-12-04 · spec · Q16
**Asked by:** Claude
**Q:** **[spec · clarifying question]** The rules OWL cannot state (budget department = owning team's department; at most one budget per resource per period; validFrom ≤ validTo) concern budget instances, and the ontology holds none (0010 non-goal). How should they be covered?
**Options offered:** scopeNote text only (Recommended) · Also an instance-data checker
**A:** "scopeNote text only (Recommended)"
**Effect:** replaces the check script proposed in Q9: these rules are `skos:scopeNote` text, covered by the UAT; no instance-data checker.

### 2026-12-04 · spec · Q17
**Asked by:** Claude
**Q:** **[spec · clarifying question]** Which status should the new WorkloadBudget elements get? Spec 0010 used CONFIRMED; the draft proposal said DRAFT.
**Options offered:** CONFIRMED (Recommended) · DRAFT
**A:** "CONFIRMED (Recommended)"
**Effect:** every element added or changed by spec 0011 has `:status :CONFIRMED`.

### 2026-12-04 · spec · Q18
**Asked by:** Claude
**Q:** **[spec · clarifying question]** The LAB_to_DEV step will 'promote only FundedPlatformResources'. Should DEV_to_ACC and ACC_to_PRD carry the same restriction, so the ontology also says a resource promoted to ACC or PRD has a WorkloadBudget?
**Options offered:** All three steps (Recommended) · LAB_to_DEV only
**A:** "All three steps (Recommended)"
**Effect:** `:LAB_to_DEV`, `:DEV_to_ACC` and `:ACC_to_PRD` each ⊑ `:promotes` only `:FundedPlatformResource`. Approval1 alone carries the "approves a WorkloadBudget" restriction.

### 2026-12-04 · spec · Q19
**Asked by:** Claude
**Q:** **[spec · clarifying question]** Your new Approval1 definition says it validates the requested WorkloadBudget. When the department allocates the next period's WorkloadBudget for a resource already in DEV/ACC/PRD, does that need Approval1 again?
**Options offered:** No, renewal is the department's call · Yes, each period is re-approved
**A:** "No, renewal is the department's call"
**Effect:** Approval1 approves the first WorkloadBudget; the ProductDepartment allocates later periods without a new review (re-approval only for major changes, per the Approval1 definition). Stated in the scopeNote.

### 2026-12-04 · spec · Q20
**Asked by:** Claude
**Q:** **[spec · clarifying question]** A department adjusts a WorkloadBudget when operating costs rise or fall. Is that an adjustment of the same period's instance, and does it need any approval?
**Options offered:** Same instance, no approval · Same instance, needs approval
**A:** "Let's neglect this technical detail. NOTE: if costs change, the owner team has to request budget adjustment. Let's leave out the budget adjustment process from this ontology."
**Effect:** non-goal: no adjustment process, class or property. The scopeNote may say only that the owning ProductTeam requests an adjustment when costs change.

### 2026-12-04 · spec · Q21
**Asked by:** Claude
**Q:** **[spec · approval]** Do you approve spec 0011 (WorkloadBudget, system scope) as summarised above and written in docs/specs/0011-workload-budget/spec.md?
**Options offered:** Approve · Changes needed
**A:** "Approve"
**Effect:** spec 0011 set to `approved`; idea set to `specified`.

### 2026-12-04 · plan · Q22
**Asked by:** Claude
**Q:** **[plan · spec change]** Spec 0011 defines FundedPlatformResource ≡ PlatformResource ⊓ (hasWorkloadBudget some WorkloadBudget), and its NFR and AC-5 expect the domain-ai-expert reasoner to infer FundedPlatformResource from a stated WorkloadBudget. A scratch run shows the reasoner has no intersection rules (cls-int1/int2), so that inference gives Unknown (the 5 UAT statements still pass). How should this be fixed?
**Options offered:** Restriction form (Recommended) · Add intersection rules to the app · Keep it, accept Unknown
**A:** "Restriction form (Recommended)"
**Effect:** spec FR-5, NFR, AC-5 and the diagram edge case changed: `:FundedPlatformResource` ⊑ `:PlatformResource` and ≡ (`:hasWorkloadBudget` some `:WorkloadBudget`). Same meaning, because `:hasWorkloadBudget` links only PlatformResources (inverse of `:paysForResource`, range `:PlatformResource`). No app change.

### 2026-12-04 · plan · Q23
**Asked by:** Claude
**Q:** **[plan · spec change]** AC-1 asks that the labels and definitions of Approval1–3 and LAB/DEV/ACC/PRD be 'those of the working tree on 2026-12-04'. Taken literally, the wording has to be pinned in a fixture, and any later hand edit (for example fixing the typos in Approval1's definition) then fails the check. How should the check prove your edits are kept?
**Options offered:** Not the old wording (Recommended) · Pin today's wording
**A:** "Not the old wording (Recommended)"
**Effect:** spec AC-1 changed: each of the seven has one label and one definition, no definition is its old placeholder (the text of Approval1–3 at commit 5ac9568, "The <X> environment of the AcmeAnalyticalPlatform." for the environments), and every named subject of v3 at commit 5ac9568 is still a subject. Wording is not pinned (as in specs 0005 and 0010).

### 2026-12-04 · plan · Q24
**Asked by:** Claude
**Q:** **[plan · plan approval]** Do you approve plan 0011 (docs/specs/0011-workload-budget/plan.md and tasks.md)? In short: v3 is edited in place (5 statements change, and a 'Workload budgets' section is appended with FundedPlatformResource in restriction form); a new check, check-workload-budget.mjs (AC-1…AC-8), with helpers shared with check-departments.mjs in acme-check.mjs; check-departments adapted for the :Budget domain; the UAT set uat-0011 (5 questions, 5 statements, 1 out-of-scope) with an offline test; no app changes, no ADRs, 9 tasks.
**Options offered:** Approve · Changes needed
**A:** "Approve"
**Effect:** plan 0011 set to `approved`; idea set to `planned`.

### 2026-12-04 · implement · Q25
**Asked by:** Claude
**Q:** **[implement · T9 live acceptance]** T1–T8 are done and every offline gate passes: lint, typecheck, npm test (24/24 tools tests) and both UAT sets offline (0010: 10/10, 0011: 11/11). The last step of T9 is the live run `./20_run_all_UAT.sh`, which asks Claude all 21 items with your ANTHROPIC_API_KEY (costs money) and needs 100 %. Should I run it now?
**Options offered:** Run it now (Recommended) · I'll run it myself · Skip live, review now
**A:** "Run it now (Recommended)"
**Effect:** Claude runs `./20_run_all_UAT.sh` live, re-runs a failing item once with `--only`, and ticks T9 only if both sets pass at 100 %.

### 2026-12-04 · implement · Q26
**Asked by:** Claude
**Q:** **[implement · T9 deviation]** Live result: UAT 0011 passed 11/11. UAT 0010 failed 3 of 10. When re-run alone with --only, Q2 and S3 passed, but S4 ('A ProductTeam belongs to a ProductDepartment') passes only 2 of 5 runs on the new v3. Offline, the reasoner gives the same verdicts on the old and new v3 for every encoding Claude tries: 'belongsToDepartment _:d, _:d a ProductDepartment' → Unknown, 'some' → Unknown, 'exactly 1' → True. So S4 passes only when Claude retries with 'exactly 1'. This is variance in Claude's runs and existed before spec 0011. FR-12 asks that the 0010 set still passes live. How should I close T9?
**Options offered:** Accept, record in review (Recommended) · Re-run full 0010 set live · Leave T9 open
**A:** "Accept, record in review (Recommended)"
**Effect:** T9 ticked. The live result goes into the spec's review: 0011 passed 11/11; 0010 S4 is flaky (2 of 5 runs pass on the new v3, 1 of 1 on v3 at 5ac9568), and its verdicts are the same on both files. Making 0010 S4 stable is a follow-up for a new idea, in the user's own words (rule 1).
