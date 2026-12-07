# ADR-1025: Build ontologies from statements, with the statement file in place of a spec

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-07
- **Related:** idea [0020](../../ideas/0020-ontology-building-skills.md); ADR-1022, [ADR-1024](1024-one-directory-per-ontology-version-gated-by-its-uats.md)

## Context
So far every change to the ACME ontology went through an idea, a spec and a plan (specs 0010, 0011, 0013, 0017). That is heavy for a single sentence about the domain, and it assumes a user who can judge OWL modelling. The user wants to give plain statements, choose between explained alternatives and see the result at once, and later to offer this to people without ontology knowledge.

## Decision
We will:
1. Let an ontology be changed **statement by statement** with the `/add-statement` skill. The file `<ONTOLOGY_DIRECTORY>/statements/NNNN-slug.md` holds the user's exact words, conflicts, alternatives, decision, result and Q&A log. For these changes it takes the place of the idea, spec and plan. Code, tooling and apps still need a spec.
2. Have the user approve twice: the modelling alternative and the UATs before the ontology changes, and the shown change after it. A statement is `DRAFT` until the second approval.
3. Keep the UATs as the gate (ADR-1024). The skill uses the existing offline run to test alternatives and contradictions, and adds no code.
4. Store the active ontology in `.active-ontology.json` at the repo root, **git-ignored**, written by `/set-active-ontology`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Idea, spec and plan for every ontology change | One process for everything | Three documents for one sentence; hard for newcomers | The reason for this ADR |
| Commit the active ontology | Same default for everyone | One person's choice changes another's; noise in commits | It is a personal working choice |
| Name the ontology in every `/add-statement` call | No stored state | Repetitive; easy to change the wrong version | The user asked for an active ontology |

## Consequences
- **Positive:** small, traceable changes; each axiom leads back to a sentence of the user and to UATs.
- **Negative / trade-offs:** two ways to change an ontology. The quality of the alternatives depends on the model, and the offline reasoner does not check every OWL construct; the skill's guide lists which.
- **Follow-up:** skills `set-active-ontology` and `add-statement`, `.gitignore`, `data/README.md`, root `CLAUDE.md`.
