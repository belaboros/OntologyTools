---
name: define-relation
description: Define a relation between existing terms of the active ontology. Checks what exists, asks what the relation means (every or some, can or must, how many), shows modelling alternatives and proposed UATs, applies what the user picks, and shows the change for approval. Use when the user runs /define-relation or asks to connect classes or individuals of the ontology. To rename or change an existing relation, use change-relation.
argument-hint: <name of the relation> [description of the relation]
---

Define this relation in the active ontology: $ARGUMENTS

The first part is the name, the rest (may be empty) is the description. A name of several words may be in quotes. If it is unclear where the name ends, say how you split it.

This skill is a variant of `add-statement`. Read [its steps](../add-statement/SKILL.md) and the [modelling guide](../add-statement/modelling-guide.md) first, and follow them, including "Rules that hold throughout", with the differences below. Where they say "the statement", read "the relation and its description". Start question labels with `define-relation`.

**Steps 1 and 2 (active ontology, DRAFT).** The same record: `<dir>/statements/NNNN-slug.md`, in the same number sequence. Quote the user's input as `/define-relation <what they typed>`.

**Step 3a (look for the relation and its ends).** Search names, labels, synonyms and definitions of the object properties, also for the reverse direction ("owned by" for "owns") and for a more general or more specific relation. Tell the user what you found and propose one of these:

| Found | Propose |
|-------|---------|
| Nothing | Create it |
| The same relation between the same terms | Leave it as it is, or change it: continue with the [`change-relation`](../change-relation/SKILL.md) skill, in the same record |
| The same relation between other terms | Reuse it: widen its domain or range, or add a rule for the new terms |
| The reverse direction | Use the existing one, or add this one with `owl:inverseOf` |
| A more general relation | Reuse it, or add this one with `rdfs:subPropertyOf` |
| The name is a thing, not a connection | `/define-term` |

The relation connects terms that exist. If an end is missing, say which one and offer to define it first with the `define-term` skill; then continue here.

**Step 3b (ask what it means).** Unlike `add-statement`, ask before you model. Skip what the description or the ontology already answers. Use AskUserQuestion, at most 4 questions per round, in the user's own terms and with a concrete example, never in OWL terms. Log each answer at once.

| Question | Example | Leads to |
|----------|---------|----------|
| From what, to what? Kinds, or single named things? | any team, or only "Sales Insights"? | Domain and range or a rule on a class; a plain fact between individuals; `owl:hasValue` from a kind to one named thing |
| Does **every** one have it, or **can** it have it? | Does every team own a resource, or may a team own none? | Every: `owl:someValuesFrom` or `owl:hasValue`. Can: only domain and range, no rule |
| To **any** of them, or **only** to certain ones? | Any resource, or only dashboards? | Range, or `owl:allValuesFrom` |
| How many, seen from each end? | Can a resource have two owners? | `owl:FunctionalProperty` or a cardinality |
| May something else have this relation too? | Can an engineer own one as well? | One class or an `owl:unionOf` as the domain; no domain if it stays open |

Ask about the reverse direction, steps in a row ("part of a part"), or details of the relation itself (since when, in which role) only if the description hints at them. Finish by saying the relation back in one or two plain sentences.

**Step 4 (fit).** When an existing relation changes, also list everything that uses it: rules, facts, subproperties, chains, UATs. A wider domain or range concludes less than before, a narrower one concludes more; show one example of either.

**Step 5 (alternatives).** The answers rule most options out, so offer only those that still differ, even if that is just one. For each, add to what `add-statement` asks for:
- what it concludes about the things at both ends (domain and range infer, they do not check);
- **the arrow in the diagram**: from where, to where, with which label, or that there is none. See "What the diagram draws" in the guide. If the natural model has no arrow, say so here and offer one that has, with what it changes in meaning.

**Steps 6 to 8 (pick, apply, show the change, approve)** as in `add-statement`. Anything the user types instead of picking an option is a change request: record it under `## Refinements` and return to step 4. A modified relation keeps its status; new terms go from `:DRAFT` to `:CONFIRMED` on approval. Name the arrows that are new, changed or gone in the shown change.

**Step 9 (finish)** as in `add-statement`.
