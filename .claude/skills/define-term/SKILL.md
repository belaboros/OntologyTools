---
name: define-term
description: Define a term in the active ontology - a class, a named individual, a group of things or a synonym. Checks what exists, shows modelling alternatives and proposed UATs, applies what the user picks, and shows the change for approval. Use when the user runs /define-term or asks to add or define a term or concept of the ontology. To rename or change an existing term, use change-term.
argument-hint: <name of the term> [description of the term]
---

Define this term in the active ontology: $ARGUMENTS

The first part is the name, the rest (may be empty) is the description. A name of several words may be in quotes. If it is unclear where the name ends, say how you split it.

This skill is a variant of `add-statement`. Read [its steps](../add-statement/SKILL.md) and the [modelling guide](../add-statement/modelling-guide.md) first, and follow them, including "Rules that hold throughout", with the differences below. Where they say "the statement", read "the term and its description". Start question labels with `define-term`.

**Steps 1 and 2 (active ontology, DRAFT).** The same record: `<dir>/statements/NNNN-slug.md`, in the same number sequence. Quote the user's input as `/define-term <what they typed>`.

**Step 3 (understand): look for the term first.** Search names, labels, synonyms (`skos:altLabel`), definitions and the statements for the same word, another spelling, and another word for the same thing. Tell the user what you found and propose one of these:

| Found | Propose |
|-------|---------|
| Nothing | Create it |
| The same term, the description adds nothing | Leave it as it is, and show it |
| The same term, the description adds or changes something | Change it: continue with the [`change-term`](../change-term/SKILL.md) skill, in the same record |
| Another term with the same meaning | Add the name as a synonym, or rename the term, both with `change-term` |
| The same word with another meaning | Two terms with clearly different names |
| It names a connection between things ("owns", "is part of") | `/define-relation` |

If there is no description and the ontology does not make the meaning clear, ask what it means and for one real example. Do not invent facts about the domain.

**Step 4 (fit).** When an existing term changes, also list everything that uses it: rules, relations, individuals, UATs and diagram layout files. Renaming changes its IRI, so the term loses its place in the layouts and UATs that name it break. Changing only the label does neither.

**Step 5 (alternatives).** Pick the 2 to 4 that make sense for this term. Questions that tell them apart:

| Ask yourself | Model |
|--------------|-------|
| Are there many of them, and can new ones appear? | Class |
| Is it one concrete thing with a name? | Named individual, with a class as its kind if there is one |
| Is it a special kind of something that exists? | Subclass |
| Is it a fixed list of named things? | Class with `owl:oneOf`, and `owl:AllDifferent` |
| Is it a group made up of existing kinds ("teams and engineers")? | Class equivalent to an `owl:unionOf`; add disjointness only if the kinds exclude each other |
| Does a condition decide what belongs to it ("teams that use the platform")? | Subclass, plus a rule from the condition to the class. The guide says which conditions the reasoner checks |
| Is it only another word? | `skos:altLabel` |
| Is it a value, such as a name, a date or an amount? | Datatype property |

Show the proposed label, definition and level with each alternative; the user can change them. Add only the term and what its description says: connections to other terms that the description does not mention belong to `/define-relation`. If you propose a separation (disjointness) the user did not mention, mark it as your addition.

**Steps 6 to 8 (pick, apply, show the change, approve)** as in `add-statement`. Anything the user types instead of picking an option is a change request: record it under `## Refinements` and return to step 4. A modified term keeps its status; new terms go from `:DRAFT` to `:CONFIRMED` on approval.

**Step 9 (finish)** as in `add-statement`. Suggest `/define-relation` if the term is not connected to anything yet.
