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

## Q&A log

### 2026-12-07 · architecture · Q1
**Asked by:** Claude
**Q:** [Claude] Do you accept ADR-1025? It says that for ontology content, the statement file replaces the idea, spec and plan, while code still needs a spec.
**Options offered:** free text
**A:** I accept ADR-1025
**Effect:** ADR-1025 set to accepted
