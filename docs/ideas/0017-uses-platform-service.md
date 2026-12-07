# 0017 · Show which PlatformServices ProductTeams and Engineers use: a usesPlatformService arrow

- **Status:** done
- **Scope:** system
- **Captured:** 2026-12-07
- **Spec:** [0017-uses-platform-service](../specs/0017-uses-platform-service/spec.md), [plan](../specs/0017-uses-platform-service/plan.md)

## Original idea

> add a usesPlatformService arrow
> - from ProductTeam to PlatformService at level-1 and
> - from Engineer to PlatformService at level-3
>
> to make it explicitely visible for the user of the ontolgy.

Context (not part of the idea): the question that led to it, and a possible direction, are in the Q&A log, Q1. Related: idea [0016](0016-draw-union-domains-and-ranges.md) (the editor draws union domains and ranges as one arrow per class).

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

### 2026-12-07 · idea · Q1
**Asked by:** user
**Q:** How does the ontology represents that : "A ProductTeam can build platform resources with the platform services." since there is no arrow between PlatformTeam and PlatformServices.
**Options offered:** free text
**A:** (Claude, summary; "PlatformTeam" was read as ProductTeam) Indirectly, through PlatformResource: it is `createdBy` a ProductTeam or an Engineer, and `createdWith` at least one PlatformService. The whole sentence is only in `skos:definition` texts, which a reasoner ignores. No property links a ProductTeam directly to a PlatformService, and "can" (permission) is not formally expressed. Claude suggested a property `usesPlatformService` with range PlatformService, derived with `owl:propertyChainAxiom ( :creates :createdWith )`, and warned that a domain of ProductTeam alone would wrongly classify Engineers as ProductTeams.
**Effect:** This idea was captured. Possible direction, to be decided in `/spec`: one level 1 property whose domain is the union of ProductTeam and Engineer. Since spec 0016 the editor should draw it as one arrow per class, with the Engineer arrow appearing from level 3, where Engineer itself becomes visible. Not tested yet.

### 2026-12-07 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] What should "uses platform service" mean? Today the ontology says a PlatformResource is created by a ProductTeam or Engineer, and created with a PlatformService. The PlatformService definition says services are used to "create/manage/use" PlatformResources.
**Options offered:** Broad use, creating implies it (Recommended): whoever creates a resource with a service uses that service (a reasoner infers it); using a service in other ways, e.g. to manage a resource, also counts and can be stated directly · Only creating counts: the definition text limits use to creating PlatformResources; the reasoner infers the same, only the meaning in the text is narrower · Visible arrow only: a plain property with no inference; creating a resource with a service would not imply using the service
**A:** "Broad use, creating implies it (Recommended)"
**Effect:** The property is inferred from creating a resource with a service, and its definition covers other use as well.

### 2026-12-07 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] Can a PlatformTeam use a PlatformService? If the arrow starts only at ProductTeam and Engineer, the ontology makes "a PlatformTeam uses a PlatformService" False, because PlatformTeam is disjoint from both. Engineers who are members of a PlatformTeam can still use services.
**Options offered:** No, False is right (Recommended): only ProductTeams and Engineers are users; a PlatformTeam builds, runs and owns services; matches your idea and the current definitions · Leave it open: the ontology should not rule it out; this needs a different way to model the arrows, because a domain of ProductTeam and Engineer always rules it out · Yes, PlatformTeams too: PlatformTeam is added as a user, which adds a third arrow at level 1
**A:** "No, False is right (Recommended)"
**Effect:** The domain is exactly the union of ProductTeam and Engineer. A UAT statement expects False for a PlatformTeam.

### 2026-12-07 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] When a ProductTeam uses a PlatformService, do the Engineers who are members of that team automatically use it too?
**Options offered:** No, keep them separate (Recommended): an Engineer's use is inferred only from resources that Engineer created; not every team member uses every service of the team · Yes, infer it: every member of the team is inferred to use all services the team uses
**A:** "No, keep them separate (Recommended)"
**Effect:** No inference through team membership; recorded as a non-goal and checked.

### 2026-12-07 · spec · Q5
**Asked by:** Claude
**Q:** [spec · scope] Is the scope "system": edit the ACME ontology v4.0, with its UATs and checks, and change no app code? I tried one property on a scratch copy: the editor draws the ProductTeam arrow from level 1 and the Engineer arrow from level 3, and all existing UATs still pass offline.
**Options offered:** System, edit v4.0 in place (Recommended): the directory name stays v4.0; the version rules allow this because no committed UAT breaks · System, rename to v4.1: a MINOR bump by renaming the directory; paths in the tools, tests and docs that name v4.0 are updated too
**A:** "System, edit v4.0 in place (Recommended)"
**Effect:** Scope set to `system`. `data/ontology-acme-analytical-platform-v4.0/` is edited in place; no app code changes.

### 2026-12-07 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] Two existing definitions mention only ProductTeams as users: PlatformService ("to be used by ProductTeams to create/manage/use PlatformResources") and allowsCreating ("lets ProductTeams create PlatformResources of a kind"). Should this change also add Engineers to them, so the text agrees with the new arrow?
**Options offered:** Yes, update both (Recommended): only the wording changes; otherwise the domain-ai-expert could cite text that contradicts the Engineer arrow · No, only add the arrow: the existing texts stay as they are
**A:** "Yes, update both (Recommended)"
**Effect:** Added FR-4 to spec.

### 2026-12-07 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] Should there be a named inverse, "used by" (PlatformService used by ProductTeam or Engineer)? Most properties in the ontology have one. Without its own domain and range it adds no arrow to the diagram.
**Options offered:** No inverse (Recommended): the smallest change; the question "who uses this service?" can be answered from usesPlatformService itself · Add platformServiceUsedBy: consistent with pairs like exposesPlatformService / exposedBy; one more term to maintain
**A:** "No inverse (Recommended)"
**Effect:** Recorded as a non-goal.

### 2026-12-07 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the change be checked? Specs 0010, 0011 and 0013 each have a UAT set and also a structural check command (npm run check:...).
**Options offered:** UAT and reasoner checks, arrow test (Recommended): a small UAT set, offline inference checks, and one automated test that the ontology gives the right arrows at each level; no new npm command · Also a check command: the same, plus npm run check:uses-platform-service like the earlier specs; more tooling for one property · UAT set only: the least work, but nothing automated would check that the arrows appear at the right levels, which is the point of the idea
**A:** "UAT and reasoner checks, arrow test (Recommended)"
**Effect:** Added FR-6 to FR-8 to spec; no new npm command.

### 2026-12-07 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] Who places the new arrows in the saved diagram layouts (L1 to L4)? You have uncommitted layout changes in those four files now. The editor adds missing arrows by itself when you open the ontology and keeps your saved positions.
**Options offered:** I do, in the editor (Recommended): as in spec 0016, the implementation does not touch the layout files; you open each level, adjust and save · Part of the implementation: Claude adds the arrow routes to the four files on top of your current changes, and you check the picture
**A:** "I do, in the editor (Recommended)"
**Effect:** Recorded as a non-goal: the implementation does not change the layout files.

### 2026-12-07 · spec · Q10
**Asked by:** Claude
**Q:** [spec · spec approval] Do you approve spec 0017 (docs/specs/0017-uses-platform-service/spec.md)? It adds one property, usesPlatformService, from ProductTeam or Engineer to PlatformService (level 1, status CONFIRMED), inferred when a resource is created with a service, plus UATs, reasoner checks and a test of the arrows per level.
**Options offered:** Approve: the spec becomes approved and the idea specified; the next step is /plan 0017 in a fresh session · Request changes: tell me what to change; the spec stays a draft
**A:** "Approve"
**Effect:** Spec set to `approved`, idea set to `specified`, both indexes updated.

### 2026-12-07 · plan · Q11
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0017 (docs/specs/0017-uses-platform-service/plan.md and tasks.md, 6 tasks)? It adds the usesPlatformService property to ACME v4.0 in place, plus UATs, reasoner checks and an arrow test. The arrow test lives in tools/ontology/ and starts a small new script in the diagram editor's test/support/ folder, because tools may not import app code and the editor's tests do not read data/. The editor's src/ and your layout files are not touched.
**Options offered:** Approve: the plan becomes approved and the idea planned; the next step is /implement 0017 in a fresh session · Request changes: tell me what to change; the plan stays a draft
**A:** "Approve"
**Effect:** Plan set to `approved`, idea set to `planned`, both indexes updated.
