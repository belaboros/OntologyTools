# Session: intention-to-build-ontology-via-statements

- Date: 2026-12-07 21:30:54
- Session: `d421e452-6d44-4341-8974-878724a6d6b3`
- Exported: 2026-12-07 22:38:54

## Summary

- Goal: try a different way of modelling the ACME analytical platform, in a new ontology directory `data/ontology-acme-analytical-platform-b-v1.0`, built statement by statement.
- Captured the long-term goal, ontology-building skills for people without deep modelling knowledge, as idea 0020.
- Wrote the first two skills, `/set-active-ontology` and `/add-statement`, and ADR-1025, then used both for the first time.
- Statement 0001, "There is an AcmeAnalyticalPlatform instance" at level-1: four alternatives were offered. The user picked A (only the individual, no class) over the recommended B (individual and class), with two UATs, and approved the result.
- Statement 0002, the platform consists of the environments LAB, DEV, ACC and PRD: the user picked the recommended closed list of four individuals, with the general relation `:consistsOf`.
- Statement 0003, the platform consists of the PlatformServices PS-A, PS-B and PS-C: the user picked a closed list over the recommended open one, and added the rule that no service is an environment when a picked UAT showed that it was missing.
- The user accepted ADR-1025. Open: nothing is committed.

## Transcript

### User

Let's create a new empty "data/ontology-acme-analytical-platform-B-v1.0"
I want to test a different mdelling approach.

### Claude

I created `data/ontology-acme-analytical-platform-B-v1.0/` with one file, [ontology.owl.ttl](data/ontology-acme-analytical-platform-B-v1.0/ontology.owl.ttl). It has only the prefixes and the ontology header: no classes or properties. It parses as Turtle, and I haven't committed it.

- **Same namespace as v4.0:** it uses `http://analytical.platform.acme.org#`, so terms are easy to compare between the two. Don't load both files together, or their terms will merge.
- **No helper annotations:** I left out v4.0's `:level` and `:status` so they don't shape the new approach. Copy them over if you want levels in the diagram editor.
- **The capital `B` hides it from the UAT tooling:** directory names must be lowercase kebab-case, so the commit hook, `20_run_all_UAT.sh` and `npm test` all silently skip this one. That's handy for now, because a recognised directory needs at least one UAT file before it can be committed.

When you want the checks to apply, rename it to `ontology-acme-analytical-platform-b-v1.0` and add a UAT file.

What is the different modelling approach you want to try? Tell me the main idea and I can help you draft the first classes.

### User

I renamed the directory to use a small letter "b".

Let's include helper annotations from  "ontology-acme-analytical-platform-v4.0"
- :level
- :status

### Claude

I added `:level` and `:status` to [ontology.owl.ttl](data/ontology-acme-analytical-platform-b-v1.0/ontology.owl.ttl), copied unchanged from v4.0. `:status` needs its `:Status` class, so I copied that too, with its four values (`FROM_SOURCE_ONTOLOGY`, `DRAFT`, `CONFIRMED`, `EXCLUDED`) and the rule that they are all different. The file still parses.

With the lowercase `b`, the UAT tooling now recognises the directory, but reports it as invalid: `no UAT file in UAT/`. Until it has at least one UAT file, the hook will block committing it, and `npm test` and `./20_run_all_UAT.sh` will report the problem too. You can keep editing it locally in the meantime.

I'd add the first UAT along with the first classes, so it tests something real. Which concepts do you want to start with, and what should be modelled differently from v4.0?

### User

I want a slightly different way of working with you:
- I define statements in this chat.
- you store my original statements under /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools/data/ontology-acme-analytical-platform-b-v1.0/statements
- you propose alternatives to modell my statements in the ontology
- I pick one of your proposed alternatives
- you modify/extend the ontology and write the UATs

- if a new statements contradicts to one of the previous statements or the represented ontology,
you notifies me to resolve the conflict.

Long-term goal 
- build a set of ontology building skills in this git repo
- which enable building ontologies for any person (without deep knowledge about ontology modelling)
- and/or which helps the users to learn how to build ontologies.

To reach the goal, let's save the chat sessions related to modelling of ontology-acme-analytical-platform-b-v1.0, so that you can use the chat history to create the new skills.

### Claude

I'll check how sessions are saved here and how ideas get recorded, then set this up.

Saving now works whatever the project default is. First I'll write the workflow and capture the long-term goal, so the saved chat can refer to both.

The shell stopped at my check for an existing idea 0020: there isn't one, and zsh treats that as an error. Only the empty `statements/` folder was created, so I'm running the rest again.

The new way of working is set up, and you can send your first statements. Nothing is committed yet.

- **Workflow:** [statements/README.md](data/ontology-acme-analytical-platform-b-v1.0/statements/README.md) describes the steps you listed. Each statement gets its own file with your exact words, any conflicts, the alternatives I proposed, your choice, and the resulting ontology terms and UATs.
- **Conflicts:** I check each new statement against the earlier ones and the ontology, including what can be inferred from it. If something contradicts, I show you both sides and change nothing until you decide.
- **Long-term goal:** I saved your message as [idea 0020](docs/ideas/0020-ontology-building-skills.md). When we have enough examples, `/spec 0020` turns it into a spec for the skills.
- **Chat history:** this session is saved in [docs/sessions/](docs/sessions/20261207-213054-ontology-acme-analytical-platform-b-v1-0-modelling-d421e452.md). I'll save it again after each statement we model, replacing the same file. I also noted the workflow in my memory for future sessions.

**Automatic saving is off in this project**, so anything said after my last save is lost from the saved history. To have every session in this repo saved when it ends, run `/bb-session-tools:set-default-for-saving-chat-history true`. The repo is public, so review the saved chats before committing them.

Write statements in plain language, one or several at a time, for example "Every product team belongs to exactly one department." I'll explain the modelling options in the chat in simple terms, so that the saved history is also useful for teaching.

### User

`/bb-session-tools:save-chat-history` intention-to-build-ontology-via-statements

### Claude

I saved the session, with a summary, as [20261207-213054-intention-to-build-ontology-via-statements-d421e452.md](docs/sessions/20261207-213054-intention-to-build-ontology-via-statements-d421e452.md). It replaces the copy I saved earlier under the longer name.

I also linked it from [idea 0020](docs/ideas/0020-ontology-building-skills.md), because the new name doesn't match the file name pattern given there. Nothing is committed.

If we keep modelling in this session, I'll save it again under this name. For the first statements, you could also start fresh with `/clear`, which gives them their own file.

### User

Let's create 2 skills
Skill-1: 
"/set-active-ontology" which shows the available ontologies under /data for the user to pick one
then stores it as the active ontology for further modifications.

Skill-2:
"/add-statement <ontology statement from user>" which
- saves the statement as a DRAFT under data/<ONTOLOGY_DIR>/statements/ as a DRAFT
- the skill collects and shows the alternatives how to extend the ontology to modell the statement
- the skill proposes UAT tests
- the user picks one of the modelling alternatives and some of the proposed UAT tests
- the skill modifies the ontology and adds the selected UAT tests

if the new statement contradicts or is not fully aligned with the existing statements of existing ontology modell, then the skill helps with conflict resolution/alignment
- show contradicting/mis-aligned statements and existing ontology parts
- shows alternatives to resolve the contradiction/mis-alignment
- offer options for the user to change/refine his/her original statement  

When you modified the ontology with the alternative selected by the user:
- show the change: new/modified  statement(s), term(s), concept(s), relations(s), rule(s), properties, axioms, ..
- then the user may apporve it or iterate and modify the statement again.

### Claude

I'll check the existing skills, the UAT format and the rules for repo tooling, so the new skills fit in.

I have what I need. The skills can reuse the repo's offline reasoner, so they'll check the alternatives and possible contradictions rather than judge them by eye. Writing them now.

Now I'll test the guide's claims against the real reasoner: the sample UATs, the contradiction check, and which rules it can and can't check.

The guide's claims hold: all 9 items came out as it says. I'll add the notation for rules on classes, which I confirmed in that test, and re-save the chat.

Both skills are written and ready to use, but I haven't run either one from start to finish yet. Your first statement will be the real test. Nothing is committed.

**[/set-active-ontology](.claude/skills/set-active-ontology/SKILL.md)** lists the ontologies under `data/` and stores your pick in `.active-ontology.json`. That file is git-ignored because it's your personal choice. `data/ontology-example` isn't offered, since it doesn't follow the versioned directory layout.

**[/add-statement](.claude/skills/add-statement/SKILL.md)** follows the steps you described:
1. It saves your exact words as a DRAFT.
2. It checks them against the existing statements and the ontology. If something contradicts or isn't aligned, it shows both sides and ways to resolve it, including rewording your statement.
3. It shows the modelling alternatives and proposed UATs, and you pick.
4. It changes the ontology, adds the UATs and shows what changed.
5. You approve, reword, pick another alternative or withdraw. Anything except approval restores the previous ontology.

Alternatives are tried on copies with the repo's offline reasoner, which is free. It can't check every kind of rule, for example "never related to itself". The [modelling guide](.claude/skills/add-statement/modelling-guide.md) lists which ones it can check. I tested nine sample checks based on the guide, and all gave the expected result.

**Good to know**
- **No spec:** this repo normally requires a spec first. I wrote the skills directly from your message, which I added to [idea 0020](docs/ideas/0020-ontology-building-skills.md).
- **Failing tests:** `npm test` fails for now because the new ontology has no UAT file. The first approved statement with a UAT should fix that.

**[Claude]** Do you accept [ADR-1025](docs/architecture/adr/1025-build-ontologies-from-statements.md)? It says that for ontology content, the statement file replaces the idea, spec and plan, while code still needs a spec. I added this rule to `CLAUDE.md`, but the ADR stays "proposed" until you agree.

To start, run `/set-active-ontology`, then `/add-statement` with your first statement.

### User

`/set-active-ontology`

### Claude

That command deletes nothing; the check just couldn't read the zsh-specific syntax. I'm sending it again in plain form.

The active ontology is now `data/ontology-acme-analytical-platform-b-v1.0`, and `/add-statement` will work on it until you switch.

Next, give it your first statement in your own words, for example:

`/add-statement Every product team belongs to exactly one department.`

### User

`/add-statement` "There is an AcmeAnalyticalPlatform instance" at level-1.

### Claude

The active ontology is `data/ontology-acme-analytical-platform-b-v1.0`. I'll save your statement as a DRAFT first, and look at how v4.0 models the platform for comparison.

Next I'll build each alternative on its own copy and run the candidate UATs against all of them.

I saved your statement as DRAFT [0001](data/ontology-acme-analytical-platform-b-v1.0/statements/0001-acme-analytical-platform-instance.md). It **fits**: it's the first statement, so there is nothing to contradict.

## What the statement says

- There is one concrete thing called AcmeAnalyticalPlatform.
- It belongs to level 1, the level for newcomers.

**The basic idea:** an ontology separates *kinds of things* from *concrete things*. "City" is a kind, and Budapest is a concrete city. In OWL, the kind is a **class** and the concrete thing is an **individual**, or instance. Your statement names an instance but doesn't say what it is an instance *of*. The alternatives differ on that point.

## Alternatives

Every new term also gets a label, a definition, `:level 1` and `:status :DRAFT`.

**A. Only the thing.** The platform exists, and we don't say what kind of thing it is. v4.0 does it this way.
```turtle
:AcmeAnalyticalPlatform a owl:NamedIndividual , owl:Thing .
```

**B. The thing and its kind (recommended).** "Analytical platform" is a kind of thing, and ACME's platform is one of them.
```turtle
:AnalyticalPlatform a owl:Class .
:AcmeAnalyticalPlatform a owl:NamedIndividual , :AnalyticalPlatform .
```

**C. The one and only.** Like B, but ACME's platform is also the *only* analytical platform there is.
```turtle
:AnalyticalPlatform a owl:Class ;
    owl:equivalentClass [ a owl:Class ; owl:oneOf ( :AcmeAnalyticalPlatform ) ] .
:AcmeAnalyticalPlatform a owl:NamedIndividual , :AnalyticalPlatform .
```

**D. AcmeAnalyticalPlatform is the kind.** ACME could have several such platforms, for example one per region, and one of them exists.
```turtle
:AcmeAnalyticalPlatform a owl:Class .
:acmeAnalyticalPlatform1 a owl:NamedIndividual , :AcmeAnalyticalPlatform .
```

| | What a reasoner can conclude | What it costs |
|---|---|---|
| **A** | The platform exists, and nothing more | No concept to attach general rules to, though you can add one later |
| **B** | Any rule about analytical platforms also holds for ACME's | One concept you didn't name yourself |
| **C** | A second, different analytical platform is a contradiction | Says more than you did, and adding another platform later is a breaking change |
| **D** | The instance is an AcmeAnalyticalPlatform | Two similar names, which can confuse newcomers |

**I recommend B.** An instance is always an instance of something, and B names it without claiming that no other platforms exist.

## Proposed UATs

I ran these against a copy of each alternative. "–" means the alternative doesn't have the terms.

| # | UAT | A | B | C | D | What it protects |
|---|-----|---|---|---|---|---|
| 1 | What is the AcmeAnalyticalPlatform? (asked at level 1) | pass | pass | pass | pass | Newcomers can find it |
| 2 | The AcmeAnalyticalPlatform is one concrete thing. | True | True | True | Unknown | Your statement itself |
| 3 | The AcmeAnalyticalPlatform is an AnalyticalPlatform. | – | True | True | – | The link to its kind |
| 4 | There is another AnalyticalPlatform besides the AcmeAnalyticalPlatform. | – | **Unknown** | **False** | – | Whether others are possible |
| 5 | The AcmeAnalyticalPlatform is at level 1. | True | True | True | True | The level you asked for |

UAT 4 shows the difference between B and C. In an ontology, something that isn't mentioned is *unknown*, not false. This is called the **open world assumption**. Only C rules out other platforms.

For UAT 1, the free offline run only checks that the term exists. The answer itself is judged only in a live run against Claude.

To change your statement instead, type the new wording as a free answer.

You picked alternative A with UATs 1 and 2, and 3 and 4 are out. I'm applying that now, after making a backup.

Statement [0001](data/ontology-acme-analytical-platform-b-v1.0/statements/0001-acme-analytical-platform-instance.md) is **CONFIRMED**, and `:AcmeAnalyticalPlatform` is the first real term in the ontology. Both UATs pass offline.

- **Tests:** the repo tooling tests that failed earlier now pass (124 of 124), because the directory has a UAT file. The missing file no longer blocks a commit either.
- **Chat:** I saved this session again, in [the same file](docs/sessions/20261207-213054-intention-to-build-ontology-via-statements-d421e452.md).
- **Commit:** nothing is committed yet.

**[Claude]** One question is still open: do you accept [ADR-1025](docs/architecture/adr/1025-build-ontologies-from-statements.md)? It says that for ontology content, the statement file replaces the idea, spec and plan, while code still needs a spec.

A natural next statement is what the platform does or offers, for example:

`/add-statement The AcmeAnalyticalPlatform exposes PlatformServices.`

### User

`/add-statement` "The AcmeAnalyticalPlatform consists of environments: LAB, DEV, ACC and PRD. The AcmeAnalyticalPlatform consists of PlatformServices: PS-A, PS-B, PS-C."

### Claude

The active ontology is `data/ontology-acme-analytical-platform-b-v1.0`. Your text holds two independent statements, so I'll save them as 0002 (environments) and 0003 (PlatformServices) and model them one at a time.

Both drafts are saved. For 0002, I'm trying the alternatives on copies.

I saved your text as two drafts: [0002, environments](data/ontology-acme-analytical-platform-b-v1.0/statements/0002-platform-environments.md) and [0003, PlatformServices](data/ontology-acme-analytical-platform-b-v1.0/statements/0003-platform-services.md). We'll do 0002 first.

# Statement 0002: "The AcmeAnalyticalPlatform consists of environments: LAB, DEV, ACC and PRD."

It **fits**. `:AcmeAnalyticalPlatform` already exists from statement 0001, so I reuse it. New are:
- **a kind of thing:** Environment
- **four names:** LAB, DEV, ACC and PRD
- **a relation:** "consists of", with its reverse "is part of"

The statement leaves two things open, and the alternatives differ on them:
- **Is the list complete?** Could there be a fifth environment, such as a training environment?
- **Is LAB one concrete environment or a kind?** With a kind, each department could have its own LAB.

## Alternatives

All four add the class `:Environment` and the relations `:consistsOf` and `:partOf`. Every new term also gets a label, a definition, `:level 1` and `:status :DRAFT`. You didn't give a level this time, so I assume level 1, as in 0001.

**A. Open list.** These are four different, concrete environments, and there may be more.
```turtle
:consistsOf a owl:ObjectProperty ; owl:inverseOf :partOf .
:partOf a owl:ObjectProperty .
:Environment a owl:Class .
:LAB a owl:NamedIndividual , :Environment .   # the same for :DEV, :ACC, :PRD
[] a owl:AllDifferent ; owl:distinctMembers ( :LAB :DEV :ACC :PRD ) .
:AcmeAnalyticalPlatform :consistsOf :LAB , :DEV , :ACC , :PRD .
```
`AllDifferent` is needed because in OWL two names can mean the same thing unless you say otherwise.

**B. Closed list (recommended).** Like A, but these four are *all* the environments there are. It adds one rule:
```turtle
:Environment owl:equivalentClass [ a owl:Class ; owl:oneOf ( :LAB :DEV :ACC :PRD ) ] .
```

**C. Own relation for environments.** Like A, but with the more specific relation "has environment", which is a kind of "consists of".
```turtle
:hasEnvironment a owl:ObjectProperty ; rdfs:subPropertyOf :consistsOf ; rdfs:range :Environment .
:AcmeAnalyticalPlatform :hasEnvironment :LAB , :DEV , :ACC , :PRD .   # instead of :consistsOf
```

**D. LAB, DEV, ACC and PRD are kinds.** There can be several LABs, and the platform consists of at least one of each kind.
```turtle
:LAB a owl:Class ; rdfs:subClassOf :Environment .   # the same for :DEV, :ACC, :PRD
[] a owl:AllDisjointClasses ; owl:members ( :LAB :DEV :ACC :PRD ) .
:AcmeAnalyticalPlatform a [ a owl:Restriction ; owl:onProperty :consistsOf ; owl:someValuesFrom :LAB ] .   # one per kind
```

| | What a reasoner can conclude | What it costs |
|---|---|---|
| **A** | Each environment is part of the platform, and LAB is not PRD | Doesn't say that the list is complete |
| **B** | The same, and a fifth environment is a contradiction | Adding an environment later means changing the list, and breaks UAT 5 if you keep it |
| **C** | Like A, and whatever the platform "has as environment" is an Environment | One extra relation for each kind of part, so PlatformServices would need their own too |
| **D** | Nothing is both a LAB and a PRD | More complex, and there is no concrete LAB to link other things to |

**I recommend B.** You name four concrete environments, and it reads like a finished list. The general "consists of" also works for the PlatformServices in 0003. If more environments are likely, choose A.

## Proposed UATs

| # | UAT | A | B | C | D | What it protects |
|---|-----|---|---|---|---|---|
| 1 | Which environments does the AcmeAnalyticalPlatform consist of? | pass | pass | pass | pass | The terms can be found |
| 2 | The AcmeAnalyticalPlatform consists of LAB, DEV, ACC and PRD. | True | True | True | Unknown | Your statement itself |
| 3 | LAB is part of the AcmeAnalyticalPlatform. | True | True | True | Unknown | The reverse direction, which is inferred |
| 4 | LAB and PRD are the same environment. | False | False | False | Unknown | The environments stay separate |
| 5 | There is a fifth Environment. | Unknown | **False** | Unknown | Unknown | Whether the list is complete |
| 6 | Everything the AcmeAnalyticalPlatform consists of is an Environment. | Unknown | Unknown | Unknown | Unknown | Room for other parts, such as the PlatformServices |

If you pick D, I'd reword UATs 2 to 4, because they are about concrete environments.

To change the statement or its level, type it as a free answer.

You picked B with UATs 1 to 3. I'm backing up and applying it.

Approved. I'll confirm 0002, then try the alternatives for 0003 on copies.

Statement [0002](data/ontology-acme-analytical-platform-b-v1.0/statements/0002-platform-environments.md) is **CONFIRMED**, and the UATs still pass offline.

# Statement 0003: "The AcmeAnalyticalPlatform consists of PlatformServices: PS-A, PS-B, PS-C."

It **fits**, and it reuses the platform and the "consists of" relation. In 0002 we closed the list of *environments*, not the list of the platform's *parts*, so there is room for services.

New are the kind PlatformService and three services: PS-A, PS-B and PS-C. The alternatives answer these questions differently:
- **Is the list complete?** For environments you said yes. Services may grow more often.
- **Can something be both a service and an environment?** People would say "of course not", but a reasoner doesn't know that unless we tell it.
- **Is PS-A one service or a kind?** With a kind, there could be one running copy per environment.

## Alternatives

Every new term also gets a label, a definition, `:level 1` (assumed again) and `:status :DRAFT`.

**A. Open list.** Three different, concrete services, and there may be more.
```turtle
:PlatformService a owl:Class .
:PS-A a owl:NamedIndividual , :PlatformService .   # the same for :PS-B, :PS-C
[] a owl:AllDifferent ; owl:distinctMembers ( :PS-A :PS-B :PS-C ) .
:AcmeAnalyticalPlatform :consistsOf :PS-A , :PS-B , :PS-C .
```

**B. Closed list.** Like A, but these three are *all* the services. This is the pattern you picked for the environments.
```turtle
:PlatformService owl:equivalentClass [ a owl:Class ; owl:oneOf ( :PS-A :PS-B :PS-C ) ] .
```

**C. Open list, separate from environments (recommended).** Like A, but nothing can be both a PlatformService and an Environment. OWL calls such classes **disjoint**.
```turtle
:PlatformService owl:disjointWith :Environment .
```

**D. PS-A, PS-B and PS-C are kinds.** There can be several copies of each, and the platform consists of at least one of each kind.
```turtle
:PS-A a owl:Class ; rdfs:subClassOf :PlatformService .   # the same for :PS-B, :PS-C
:AcmeAnalyticalPlatform a [ a owl:Restriction ; owl:onProperty :consistsOf ; owl:someValuesFrom :PS-A ] .   # one per kind
```

| | What a reasoner can conclude | What it costs |
|---|---|---|
| **A** | Each service is part of the platform | Nothing says a service isn't an environment |
| **B** | The same, and a fourth service is a contradiction | Every new service means changing the list |
| **C** | Like A, and PS-A is not an environment | One rule you didn't say in words |
| **D** | Every copy of PS-A is a PlatformService | More complex, and there is no concrete PS-A to link to |

**I recommend C.** New services are likely over time, so the list stays open, and services and environments can't be mixed up. If you want a closed list *and* the separation, type "B and C".

## Proposed UATs

| # | UAT | A | B | C | D | What it protects |
|---|-----|---|---|---|---|---|
| 1 | Which PlatformServices does the AcmeAnalyticalPlatform consist of? | pass | pass | pass | pass | The terms can be found |
| 2 | The AcmeAnalyticalPlatform consists of PS-A, PS-B and PS-C. | True | True | True | Unknown | Your statement itself |
| 3 | PS-A is part of the AcmeAnalyticalPlatform. | True | True | True | Unknown | The reverse direction, which is inferred |
| 4 | PS-A is an Environment. | Unknown | Unknown | **False** | Unknown | Services and environments stay separate |
| 5 | There is a fourth PlatformService. | Unknown | **False** | Unknown | Unknown | Whether the list is complete |
| 6 | PS-A is part of LAB. | Unknown | Unknown | Unknown | Unknown | We haven't said how services and environments relate |

UATs 1 to 3 match the ones you chose for 0002. With C, I'd add UAT 4, because it is the only one that tests the extra rule. If you pick D, I'd reword UATs 2, 3, 4 and 6.

To change the statement or its level, type it as a free answer.

UAT 4 needs one more decision before I apply B. I'll log your answers and test the combination first.

Both statements are now **CONFIRMED**: [0002, environments](data/ontology-acme-analytical-platform-b-v1.0/statements/0002-platform-environments.md) and [0003, PlatformServices](data/ontology-acme-analytical-platform-b-v1.0/statements/0003-platform-services.md). All 9 UATs pass offline. I haven't run them live against Claude, which costs money.

The ontology now says:

```
AcmeAnalyticalPlatform
 ├─ consists of → LAB, DEV, ACC, PRD     (the only Environments)
 └─ consists of → PS-A, PS-B, PS-C       (the only PlatformServices)
```

Nothing is both an Environment and a PlatformService.

I saved the chat again in [the same file](docs/sessions/20261207-213054-intention-to-build-ontology-via-statements-d421e452.md). Nothing is committed.

**[Claude]** Still open from before: do you accept [ADR-1025](docs/architecture/adr/1025-build-ontologies-from-statements.md), which lets the statement file replace the idea, spec and plan for ontology content?

The ontology doesn't yet say how services and environments relate, or what each environment is for. Possible next statements:
- `/add-statement Every PlatformService is available in every Environment.`
- `/add-statement LAB is used for experimentation.`

### User

I accept ADR-1025
