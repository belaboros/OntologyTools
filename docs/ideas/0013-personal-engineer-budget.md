# 0013 · PersonalEngineerBudget: a per-person LAB budget for self-education and experimentation

- **Status:** done
- **Scope:** system (the ACME ontology v3 in `data/ontology-acme-analytical-platform/`, its UAT folder, `tools/ontology/`)
- **Captured:** 2026-12-04
- **Spec:** [0013-personal-engineer-budget](../specs/0013-personal-engineer-budget/spec.md), [plan](../specs/0013-personal-engineer-budget/plan.md)

## Original idea

2026-12-04, the request that started it:

> Lets modify /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools/data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl
>
> Introduce PersonalEngineerBudget, which
> - is provided by the Departments to their engineers
> - to learn and test new features in the LAB environment as a self-education and experimentation
> - it is a per person budget
>
> Guid me through the steps and extend the ontology.

2026-12-04, the answers to Claude's first questions (see Q&A log Q1–Q7):

> 1. Any department
> 2. :Engineer is member of :Team
> 3. Typically quarterly. The departments may decide differently.
> 4. It is a separate pot. The resources are created with labels/properties to identify the budget.
> 5. Every platform resource in DEV, ACC or PRD is owned by a ProductTeam. But in LAB it could also a resource created by an engineer.
> 6. hard stop
> 7. "LearningBudget"

2026-12-04, the answers to Claude's follow-up questions (see Q&A log Q8–Q13):

> 1. keep "PersonalEngineerBudget
> 2. at most one budget per engineer. It is optional. Each department decides whether to provide or not and how much to which engineers.
> 3. Each engineer belongs to exactly one department. But can be member of more than 1 teams.
> 4.
>  - Yes, the PersonalPlatformResources are owned by the engineers.
>  - PersonalPlatformResources stay only in LAB environment. ProductTeams may copy the source-code to create separate PlatformResources.
> 5. PlatformTeam engineers can also create PersonalPlatformResources.
> 6. Show me the options to decide.

2026-12-04, a change of mind on the modelling choice (see Q&A log Q17):

> I changed my mind.
>
> Let's Split the PlatformResource class to:
>  - PersonalPlatformResource which can be deployed to LAB only (no promotion) and
>  - TeamPlatformResource, which can be promoted.

Related: [idea 0010](0010-departments-and-lab-budget.md) (Departments, CollectiveLabBudget) and [idea 0011](0011-workload-budget.md) (WorkloadBudget), which this extends.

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

### 2026-12-04 · idea · Q1
**Asked by:** Claude
**Q:** Which departments? Only ProductDepartments, or PlatformDepartments too? The current `:Budget` definition allows "any kind of Department".
**Options offered:** ProductDepartments only, any Department
**A:** "1. Any department"
**Effect:** `:PersonalEngineerBudget` is held by exactly one `:Department` of any kind (unlike CollectiveLabBudget and WorkloadBudget, which are ProductDepartment only).

### 2026-12-04 · idea · Q2
**Asked by:** Claude
**Q:** What is an engineer? Should `:Engineer` belong to a Team (`memberOf`), which gives the department indirectly? Or should it belong to a Department directly?
**Options offered:** member of a Team, belongs to a Department directly
**A:** "2. :Engineer is member of :Team"
**Effect:** new class `:Engineer` and a membership property to `:Team`; the engineer's department follows through the team's `:belongsToDepartment`. To decide in `/spec`: one team or several, and whether the budget's department must equal the team's department.

### 2026-12-04 · idea · Q3
**Asked by:** Claude
**Q:** Period and limits: quarterly with `validFrom`/`validTo` like the CollectiveLabBudget, and at most one per engineer per period? Is it optional for the department?
**Options offered:** free text
**A:** "3. Typically quarterly. The departments may decide differently."
**Effect:** like WorkloadBudget: no fixed period in axioms, `:validFrom`/`:validTo` reused, scopeNote says "typically a quarter". Not answered yet: at most one per engineer per period, and whether it is optional. To confirm in `/spec`.

### 2026-12-04 · idea · Q4
**Asked by:** Claude
**Q:** How does it relate to the CollectiveLabBudget? Is it a separate pot, used instead of the team's shared one? If both apply, which is spent first?
**Options offered:** free text
**A:** "4. It is a separate pot. The resources are created with labels/properties to identify the budget."
**Effect:** separate Budget; each LAB resource identifies the budget that pays for it (a property from resource to budget, to be named in `/spec`). No spending order between pots: the resource's own budget pays.

### 2026-12-04 · idea · Q5
**Asked by:** Claude
**Q:** What does it pay for? Today every PlatformResource must be created and owned by exactly one ProductTeam. Does an engineer's experiment create PlatformResources owned by their team, or "personal" resources (a new kind, or a looser rule)? This decides whether an existing axiom has to change.
**Options offered:** owned by the engineer's team, personal resources
**A:** "5. Every platform resource in DEV, ACC or PRD is owned by a ProductTeam. But in LAB it could also a resource created by an engineer."
**Effect:** the existing `:PlatformResource` axioms (createdBy / ownedBy exactly one ProductTeam) must be relaxed for LAB, while staying for resources in DEV, ACC and PRD. To decide in `/spec`: who owns an engineer-created resource, and whether it can be promoted out of LAB.

### 2026-12-04 · idea · Q6
**Asked by:** Claude
**Q:** When it hits 0: a hard stop, with the engineer's LAB resources stopped and archived, as with the other budgets?
**Options offered:** hard stop, something softer
**A:** "6. hard stop"
**Effect:** scopeNote states a balance of 0 is a hard stop for the LAB resources it pays for; enforced by policy and automation outside the ontology.

### 2026-12-04 · idea · Q7
**Asked by:** Claude
**Q:** Name and synonyms: keep `PersonalEngineerBudget`? Add synonyms such as "personal LAB budget" or "learning budget"?
**Options offered:** keep the name, add synonyms
**A:** "7. \"LearningBudget\""
**Effect:** "LearningBudget" is a name for the concept. To confirm in `/spec`: class name `:PersonalEngineerBudget` with `skos:altLabel "LearningBudget"`, or rename the class to `:LearningBudget`.

### 2026-12-04 · idea · Q8
**Asked by:** Claude
**Q:** Name: keep the class `:PersonalEngineerBudget` with "LearningBudget" as a synonym, or rename the class to `:LearningBudget`?
**Options offered:** keep the name with a synonym, rename
**A:** "1. keep \"PersonalEngineerBudget"
**Effect:** resolves Q7: class `:PersonalEngineerBudget`, label "PersonalEngineerBudget", `skos:altLabel "LearningBudget"`.

### 2026-12-04 · idea · Q9
**Asked by:** Claude
**Q:** Limits: at most one budget per engineer per period? Is the budget optional for the department?
**Options offered:** free text
**A:** "2. at most one budget per engineer. It is optional. Each department decides whether to provide or not and how much to which engineers."
**Effect:** optional (no axiom forces an engineer to have one); amounts are the department's choice and stay out of the ontology. "At most one per engineer" read as "per period", to confirm (Q14).

### 2026-12-04 · idea · Q10
**Asked by:** Claude
**Q:** Teams: is an engineer a member of exactly one team, or several? Must the budget come from that team's department?
**Options offered:** free text
**A:** "3. Each engineer belongs to exactly one department. But can be member of more than 1 teams."
**Effect:** refines Q2: an `:Engineer` belongs to exactly one `:Department` directly (not only through a team) and is a member of one or more `:Team`s. The PersonalEngineerBudget comes from the engineer's own department.

### 2026-12-04 · idea · Q11
**Asked by:** Claude
**Q:** Engineer-created resources: are they owned by the engineer? Can they be promoted out of LAB, after being handed to a ProductTeam and getting a WorkloadBudget?
**Options offered:** free text
**A:** "Yes, the PersonalPlatformResources are owned by the engineers." and "PersonalPlatformResources stay only in LAB environment. ProductTeams may copy the source-code to create separate PlatformResources."
**Effect:** new concept `:PersonalPlatformResource`: created and owned by one `:Engineer`, paid by a PersonalEngineerBudget, never promoted (stays in LAB). A ProductTeam reuses its code by creating a separate, team-owned PlatformResource; no hand-over of the personal resource.

### 2026-12-04 · idea · Q12
**Asked by:** Claude
**Q:** PlatformTeam engineers (AnalyticalDepartment): can they create these LAB resources too?
**Options offered:** free text
**A:** "5. PlatformTeam engineers can also create PersonalPlatformResources."
**Effect:** any `:Engineer`, whatever the kind of their team or department, may create PersonalPlatformResources.

### 2026-12-04 · idea · Q13
**Asked by:** Claude
**Q:** Modelling choice: relax `:PlatformResource` (recommended above) or add a separate `:PersonalPlatformResource` class?
**Options offered:** relax `:PlatformResource`, separate class
**A:** "6. Show me the options to decide."
**Effect:** Claude laid out the options (see Q14).

### 2026-12-04 · idea · Q14
**Asked by:** Claude
**Q:** [Claude] How should :PersonalPlatformResource relate to :PlatformResource? A: sub-class; PlatformResource splits into disjoint TeamPlatformResource (ProductTeam rules) + PersonalPlatformResource (Engineer). B: separate class outside PlatformResource. C: sub-class, ProductTeam rules move onto FundedPlatformResource only.
**Options offered:** A: split (Recommended) · B: separate class · C: rules on Funded only
**A:** "C: rules on Funded only"
**Effect:** `:PersonalPlatformResource` ⊑ `:PlatformResource`, created by and owned by exactly one `:Engineer`. The "created by / owned by exactly one ProductTeam" restrictions move from `:PlatformResource` to `:FundedPlatformResource`; `:createdBy`'s range widens to ProductTeam or Engineer. Accepted trade-off: an unfunded team resource in LAB is no longer required by an axiom to have a ProductTeam creator and owner. `:PersonalPlatformResource` is disjoint with `:FundedPlatformResource`, so it is never promoted.

### 2026-12-04 · idea · Q15
**Asked by:** Claude
**Q:** [Claude] You said 'at most one budget per engineer'. Budgets are typically quarterly, so: at most one PersonalEngineerBudget per engineer per period (a new one each period), or at most one ever?
**Options offered:** One per period (Recommended) · One ever
**A:** "One per period (Recommended)"
**Effect:** resolves Q9: at most one PersonalEngineerBudget per engineer per period, a new one each period if the department chooses; scopeNote text (instances are not in the ontology).

### 2026-12-04 · idea · Q16
**Asked by:** Claude
**Q:** [Claude] An engineer belongs to exactly one department but may be in several teams. May those teams belong to other departments than the engineer's own?
**Options offered:** Yes, any department · No, same department
**A:** "No, same department"
**Effect:** all of an engineer's teams belong to the engineer's own department; stated in the scopeNote (OWL 2 DL cannot enforce the equality).

### 2026-12-04 · idea · Q17
**Asked by:** user
**Q:** (change of decision) "I changed my mind. Let's Split the PlatformResource class to: PersonalPlatformResource which can be deployed to LAB only (no promotion) and TeamPlatformResource, which can be promoted."
**Options offered:** n/a
**A:** Claude adopted option A from Q14: `:PlatformResource` is covered by two disjoint sub-classes, `:TeamPlatformResource` and `:PersonalPlatformResource`. The "created by / owned by exactly one ProductTeam" restrictions move from `:PlatformResource` to `:TeamPlatformResource` (not to `:FundedPlatformResource`); `:FundedPlatformResource` ⊑ `:TeamPlatformResource`, so only team resources can be promoted, and only once funded. "Created in LAB" and "created with a PlatformService" stay on `:PlatformResource`.
**Effect:** supersedes the answer to Q14 (option C). The trade-off accepted in Q14 is gone: every team resource, funded or not, keeps the ProductTeam rules.


### 2026-12-04 · spec · Q18
**Asked by:** Claude
**Q:** [spec · scope] Like specs 0010 and 0011, this changes the ACME v3 ontology in place, adds a UAT set in data/…/UAT/, adds a check in tools/ontology/ and adapts the 0010/0011 checks. No app code changes. Scope = system?
**Options offered:** system (Recommended) · Other
**A:** "system (Recommended)"
**Effect:** Scope `system`; the spec lives in `docs/specs/0013-personal-engineer-budget/`. No app changes.

### 2026-12-04 · spec · Q19
**Asked by:** Claude
**Q:** [spec · clarifying question] Which budget may pay for a PersonalPlatformResource?
**Options offered:** Only its owner's PEB (Recommended) · PEB or CollectiveLabBudget · Any LAB-paying budget
**A:** "Only its owner's PEB (Recommended)"
**Effect:** a PersonalPlatformResource is paid only by the PersonalEngineerBudget of the engineer who owns it, never by the CollectiveLabBudget or a WorkloadBudget (FR on paying; the WorkloadBudget case is refuted by the disjointness of Team and Personal resources).

### 2026-12-04 · spec · Q20
**Asked by:** Claude
**Q:** [spec · clarifying question] Can a PersonalPlatformResource be any kind of PlatformResource (DataProduct, Dashboard, AnalyticalApplication, …)?
**Options offered:** Yes, any kind (Recommended) · Only some kinds
**A:** "Yes, any kind (Recommended)"
**Effect:** the kinds of PlatformResource stay direct sub-classes of `:PlatformResource`, independent of the Team/Personal split.

### 2026-12-04 · spec · Q21
**Asked by:** Claude
**Q:** [spec · clarifying question] What happens to an engineer's PersonalPlatformResources when they leave their department, or the department gives them no budget for the next period?
**Options offered:** Stopped and archived (Recommended) · Handed to a team · Deleted · Out of scope
**A:** "Deleted"
**Effect:** scopeNote: without a current PersonalEngineerBudget (the engineer left the department, or the department gave none for the period) the engineer's PersonalPlatformResources are deleted, not archived.

### 2026-12-04 · spec · Q22
**Asked by:** Claude
**Q:** [spec · clarifying question] When a PersonalEngineerBudget reaches 0 during its period (hard stop), what happens to the PersonalPlatformResources it pays for?
**Options offered:** Stopped; deleted at period end · Deleted at once · Stopped and archived
**A:** "Stopped; deleted at period end"
**Effect:** scopeNote: a balance of 0 stops the PersonalPlatformResources at once; they restart if the department tops the budget up; at the end of the period they are deleted unless the engineer has a budget for the next period (consistent with Q21).

### 2026-12-04 · spec · Q23
**Asked by:** Claude
**Q:** [spec · clarifying question] Which diagram levels (:level) should the new elements get? (PlatformResource is level 1; the 0010/0011 budget terms are level 3.)
**Options offered:** Split at 2, rest at 3 (Recommended) · Everything level 3 · Split at 1, rest at 3
**A:** "Everything level 3"
**Effect:** every new class, property and restriction gets `:level 3`; the levels of existing elements stay unchanged.

### 2026-12-04 · spec · Q24
**Asked by:** Claude
**Q:** [spec · clarifying question] Must every Engineer be a member of at least one Team?
**Options offered:** Yes, at least one (Recommended) · No, teams optional
**A:** "Yes, at least one (Recommended)"
**Effect:** `:Engineer` ⊑ member of at least one `:Team` (someValuesFrom), and belongs to exactly one `:Department`.

### 2026-12-04 · spec · Q25
**Asked by:** Claude
**Q:** [spec · clarifying question] Checks and acceptance: same pattern as spec 0011?
**Options offered:** Same as 0011 (Recommended) · Structural check only
**A:** "Same as 0011 (Recommended)"
**Effect:** FRs for a structural check (`npm run check:personal-engineer-budget`, in `npm test`), a UAT set `uat-0013-personal-engineer-budget.yaml` checked offline in `npm test`, and a live UAT run at 100 % as the acceptance step.

### 2026-12-04 · spec · Q26
**Asked by:** Claude
**Q:** [spec · clarifying question] How should an Engineer link to their one Department? The existing :belongsToDepartment has domain :Team, so reusing it as is would make every Engineer a Team.
**Options offered:** New property (Recommended) · Reuse belongsToDepartment
**A:** "New property (Recommended)"
**Effect:** a new functional object property `:worksInDepartment` (domain `:Engineer`, range `:Department`); `:belongsToDepartment` and the spec 0010 check are unchanged on this point.

### 2026-12-04 · spec · Q27
**Asked by:** Claude
**Q:** [spec · approval] Approve spec 0013 (PersonalEngineerBudget) as summarized above: system scope, FR-1…FR-11, existing elements keep their status, and a budget may exist before any personal resource?
**Options offered:** Approve · Changes needed
**A:** "Approve"
**Effect:** spec 0013 approved; idea set to `specified`; both indexes updated. Existing elements changed by the spec keep their level and status; a PersonalEngineerBudget needs no `:paysForPersonalResource` restriction.

### 2026-12-04 · plan · Q28
**Asked by:** Claude
**Q:** [plan · plan approval] Approve plan 0013? Summary: v3 is edited in place (the two ProductTeam restrictions move from :PlatformResource to :TeamPlatformResource; a new section 'Engineers and personal budgets' holds every new element, one restriction per line). A scratch reasoner run on a draft already confirms the spec's NFR: S3–S6 come out False, and without FundedPlatformResource ⊑ TeamPlatformResource, S4/S5 drop to Unknown. The 0010/0011 UAT sets still pass, and none of the 0005/0010/0011 checks needs changing. New check: check:personal-engineer-budget (AC-1…AC-8) with 3 altered-copy tests. UAT set of 13 items (6 questions incl. a PlatformTeam-engineer one, 6 statements, 1 out-of-scope), plus an offline inference test pinning the open-world cases. No ADR, no app or architecture change. 8 tasks.
**Options offered:** Approve · Changes needed
**A:** "Approve"
**Effect:** plan 0013 approved; idea set to `planned`; both indexes updated. Next: `/implement 0013`.

### 2026-12-04 · implement · Q29
**Asked by:** Claude
**Q:** [implement · deviation] Spec 0013 AC-9 says `npm run check:promotion-steps` "still passes". It gives 0 of 7 both before and after this change. On HEAD it fails because `acme-analytical-platform-v4.owl.ttl` is git-ignored and missing from this machine, and because the v3 SHA-256 it pins dates from before spec 0010. Its test suite passes as before because it skips when v4 is absent. How should I handle this?
**Options offered:** Record as pre-existing (Recommended) · Fix the 0005 check too · I have v4 locally elsewhere
**A:** "Record as pre-existing (Recommended)"
**Effect:** dated notes on spec 0013 AC-9 and plan 0013 (verification map): spec 0013 does not change `check:promotion-steps`; it already failed at `be7fbbc`; its suite still passes (skips without v4). No code change.

### 2026-12-04 · implement · Q30
**Asked by:** Claude
**Q:** [Claude] T8 ends with the live UAT, `./20_run_all_UAT.sh` against Claude: 34 items across three sets, and it costs money. Should I run it now?
**Options offered:** Run it now · I'll run it myself
**A:** "Run it now"
**Effect:** Claude runs the live UAT in this session and records the result in tasks.md (T8) and the spec's review.

### 2026-12-04 · implement · Q31
**Asked by:** Claude
**Q:** [implement · deviation] Live UAT for 0013 passes in full: 12/13 in the full run, and S5 passed when re-run alone. Two items from the older sets fail repeatedly. 0010 S4 ("A ProductTeam belongs to a ProductDepartment") fails 3 of 3 on the new v3 and passes 2 of 2 on v3 at be7fbbc. Claude now writes it as an existential claim (team → some department that is a ProductDepartment), which the OWL 2 RL reasoner can only answer Unknown. 0011 S4 ("A PlatformDepartment can hold a WorkloadBudget") fails with "missing :hasBudget" on the new v3 and also 2 of 2 on the old v3, so it was already failing before 0013. How should I handle these two?
**Options offered:** Record and stop here (Recommended) · Reword/adjust now · Accept as flaky
**A:** "Record and stop here (Recommended)"
**Effect:** T8 stays unticked. The live results and both findings are recorded in tasks.md (T8). The fixes (reword 0010 S4 so it names the `:belongsToDepartment` link; the `requiredIris` of 0011 S4) go to a follow-up change to specs 0010/0011.

### 2026-12-04 · implement · Q32
**Asked by:** Claude
**Q:** [Claude] After investigating why 0011 S4 fails live (it passed at the 0011 merge; ontology and eval code unchanged; 1 of 5 runs pass today, every run with the correct verdict): apply both data changes (0011 S4 drops `:hasBudget` from `requiredIris`; 0010 S4 input reworded to "The Department that a ProductTeam belongs to is a ProductDepartment.") with the test edit, dated notes on specs 0010 and 0011 and this log entry, then run a live check?
**Options offered:** (yes/no in chat)
**A:** "yes, apply both and run the live check" — and: "Replace 're-run until pass' with a fixed rule. For example, run each item N times (say 3) and require N/N, or report each item's pass rate against a threshold."
**Effect:** both data changes applied; `uat-0010.test.mjs` pins the new input; dated notes under specs 0010 and 0011. The live check runs each of the two items 3 times and requires 3 of 3.
**Result (2026-12-04):** live, 3 runs each on v3: `S4-product-team-in-product-department` (0010) 3/3 PASS. `S4-platform-department-workload-budget` (0011) 2/3: the failing run gave the correct verdict, False, but split the statement into two parts (`[False, False]`), and the scorer requires exactly the expected parts (`[False]`; `score.ts` compares the lists, `golden.ts` needs one reference per part). No data-only change can accept that; it needs an app change.

### 2026-12-04 · implement · Q33
**Asked by:** Claude
**Q:** [Claude] Live check after the two data fixes, 3 runs each: 0010 S4 passes 3/3. 0011 S4 passes 2/3; the failure had the right verdict but split the statement into two parts, and the scorer needs the exact part list. Fixing that, and making "run each item N times, require N/N" a real option of the eval command, are both code changes to domain-ai-expert, plus a change to the "re-run with --only" rule written in specs 0010/0011/0013 and the UAT README. The repo rules need a spec before code. How should I proceed?
**Options offered:** Capture an idea (Recommended) · README rule only, now · Both
**A:** "Capture an idea (Recommended)"
**Effect:** a new idea is captured with `/idea` (the fixed N/N rule in the user's words, plus the over-strict scoring cases). T8 of spec 0013 stays open until that work lets the live UAT pass under the new rule.

### 2026-12-04 · implement · Q34
**Asked by:** Claude
**Q:** [implement · deviation] 0013's own live item S5 ("A WorkloadBudget can pay for a PersonalPlatformResource", expected False) failed 3 of 3 re-runs. Claude checks it two ways. Via :paysForResource the reasoner says False. Via :paysForPersonalResource it says Unknown, because the budget kinds are not declared disjoint, so nothing stops one budget from being both a WorkloadBudget and a PersonalEngineerBudget. Adding `[] a owl:AllDisjointClasses ; owl:members ( :CollectiveLabBudget :WorkloadBudget :PersonalEngineerBudget ) .` fixes both probes offline (False), and every check and offline UAT set still passes. It is not in spec 0013. Should I add it?
**Options offered:** Add all three (Recommended) · Only PEB vs WorkloadBudget · No model change
**A:** "Add all three (Recommended)"
**Effect:** spec 0013 FR-6 and AC-6 extended, an edge case added; plan Turtle, AC-6 row and reasoner rows updated; task T9 added: the AllDisjointClasses of the three budget kinds in v3, the AC-6 check, an altered-copy test, two reasoner rows in `uat-0013.test.mjs`; S5 re-run live 3 times. Earlier, in the same session, the user asked to complete 0013 before starting idea 0014.
