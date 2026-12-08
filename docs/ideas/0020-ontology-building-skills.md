# 0020 · Ontology-building skills, learned from modelling an ontology statement by statement

- **Status:** captured
- **Scope:** TBD (decided by `/spec`: `system`, or the name of one app)
- **Captured:** 2026-12-07
- **Spec:** _none yet_

## Original idea

> I want a slightly different way of working with you:
> - I define statements in this chat.
> - you store my original statements under /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools/data/ontology-acme-analytical-platform-b-v1.0/statements
> - you propose alternatives to modell my statements in the ontology
> - I pick one of your proposed alternatives
> - you modify/extend the ontology and write the UATs
>
> - if a new statements contradicts to one of the previous statements or the represented ontology,
> you notifies me to resolve the conflict.
>
> Long-term goal
> - build a set of ontology building skills in this git repo
> - which enable building ontologies for any person (without deep knowledge about ontology modelling)
> - and/or which helps the users to learn how to build ontologies.
>
> To reach the goal, let's save the chat sessions related to modelling of ontology-acme-analytical-platform-b-v1.0, so that you can use the chat history to create the new skills.

Second message, 2026-12-07:

> Let's create 2 skills
> Skill-1:
> "/set-active-ontology" which shows the available ontologies under /data for the user to pick one
> then stores it as the active ontology for further modifications.
>
> Skill-2:
> "/add-statement <ontology statement from user>" which
> - saves the statement as a DRAFT under data/<ONTOLOGY_DIR>/statements/ as a DRAFT
> - the skill collects and shows the alternatives how to extend the ontology to modell the statement
> - the skill proposes UAT tests
> - the user picks one of the modelling alternatives and some of the proposed UAT tests
> - the skill modifies the ontology and adds the selected UAT tests
>
> if the new statement contradicts or is not fully aligned with the existing statements of existing ontology modell, then the skill helps with conflict resolution/alignment
> - show contradicting/mis-aligned statements and existing ontology parts
> - shows alternatives to resolve the contradiction/mis-alignment
> - offer options for the user to change/refine his/her original statement
>
> When you modified the ontology with the alternative selected by the user:
> - show the change: new/modified  statement(s), term(s), concept(s), relations(s), rule(s), properties, axioms, ..
> - then the user may apporve it or iterate and modify the statement again.

The first two skills, written directly from this message without a spec: [set-active-ontology](../../.claude/skills/set-active-ontology/SKILL.md) and [add-statement](../../.claude/skills/add-statement/SKILL.md) ([ADR-1025](../architecture/adr/1025-build-ontologies-from-statements.md)). The chats are saved in [docs/sessions/](../sessions/README.md), with `ontology-acme-analytical-platform-b` in the file name; the first one, where this way of working was agreed, is [intention-to-build-ontology-via-statements](../sessions/20261207-213054-intention-to-build-ontology-via-statements-d421e452.md).

Third message, 2026-12-08:

> Create a new "/define-term <name of the term> [Description of the term]" which
> - defines a new term, class, named individual, thing or group of things
>
> Intended usage:
> - the user calls the define-term skill
> - the skill checks existing terms, classes, things, ... and proposes creating or modifying a term, concept, class, thing, named individual, ... 
> - the skill proposes modelling alternatives how to modell the term: as a class, as a thing, named individual, union of ..., 
> - the skill shows the change
> - the user approves it or may request additional modifications
>
> Create a new "/define-relation <name of the relation> [description of the relation] which
> connects one or some of the existing terms, concepts, classes, individuals, ... in the ontology
>
> Intended usage:
> - the user calls the define-relation skill
> - the skill checks the existing relations, and proposes creating or modifying a relation
> - the skill asks clarification questions: any, every, 
> - the skill proposes the modelling alternatives
> - the skill shows the change
> - the user approves it or may request additional modifications

Also written directly from the message, without a spec: [define-term](../../.claude/skills/define-term/SKILL.md) and [define-relation](../../.claude/skills/define-relation/SKILL.md). They are variants of `add-statement` and keep their record in the same `statements/` files (ADR-1025).

Fourth message, 2026-12-08:

> Let's create a new skill:
>
> /remove-relation <from-term> <relation> <to-term>
>
> expected usage:
> * the skill lists the impacted UATs
> * the user approves or cancels the deletion
> * the skill removes the relation and the impacted UATs.

Also written directly from the message, without a spec: [remove-relation](../../.claude/skills/remove-relation/SKILL.md). The user approves once, before the removal, because the exact change is already shown then.

Fifth message, 2026-12-08:

> Create new skill
>
> /change-term <name of the term> "description of the expected change"
>
> intended use:
> * the user uses this skill to rename a term (the ID of the term) , change its label, description, level, status, UATs, ...
> * the skill shows the impact: UATs 
> * the user acknowledges or cancels the change
> * the user validates the change (in the UI or in the ontology.owl.ttl file)
> * the user sets the status to confirmed or leaves it as it was.
>
> /change-relation <from term> "relation" <to term> "description of the expected change"
>
> intended use:
> * the user uses this skill to rename or change relations: ID, label, description, status, level, UATs, ...
> * the skill shows the impact: UATs
> * the user acknowledges or cancels the change
> * the user validates the change (in the UI or in the ontology.owl.ttl file)
> * the user sets the status to confirmed or leaves it as it was.

Also written directly from the message, without a spec: [change-term](../../.claude/skills/change-term/SKILL.md) and its variant [change-relation](../../.claude/skills/change-relation/SKILL.md). `define-term` and `define-relation` now hand over to them when the term or relation already exists.

## Q&A log

### 2026-12-07 · architecture · Q1
**Asked by:** Claude
**Q:** [Claude] Do you accept ADR-1025? It says that for ontology content, the statement file replaces the idea, spec and plan, while code still needs a spec.
**Options offered:** free text
**A:** I accept ADR-1025
**Effect:** ADR-1025 set to accepted

### 2026-12-08 · modelling · Q2
**Asked by:** Claude
**Q:** [Claude] Should I stop saving the modelling chats? If yes, I would remove the "Save the chat" paragraph from the README, correct my memory note and delete today's saved chat.
**Options offered:** free text
**A:** yes, stop saving the modelling chats
**Effect:** the modelling chats of `ontology-acme-analytical-platform-b-v1.0` are no longer saved, unlike the original idea asked. The instruction is removed from its `statements/README.md`; the chats saved and committed before stay
