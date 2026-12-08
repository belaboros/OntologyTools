---
name: change-relation
description: Change an existing relation between two terms of the active ontology - rename its ID, or change its label, definition, level, status, ends, rules (every or some, only, how many) or UATs. Shows the impact, including the affected UATs and the other terms that share the relation, changes only after the user approves, lets the user validate the result, and then asks whether to set the status to CONFIRMED. Use when the user runs /change-relation or asks to rename, reword, move to another level or otherwise change an existing relation of the ontology.
argument-hint: <from term> "<relation>" <to term> "<description of the expected change>"
---

Change this relation of the active ontology: $ARGUMENTS

The four parts are the term it starts from, the relation, the term it points to and the expected change. A name of several words may be in quotes. If it is unclear where a name ends, say how you split it. If a term is missing, list the relations that match the rest and ask which one.

This skill is a variant of `change-term`. Read [its steps](../change-term/SKILL.md) first, with the files it refers to, and follow them with the differences below. Where they say "the term", read "the relation". Start question labels with `change-relation`, and quote the input as `/change-relation <what they typed>`.

**Step 1 (find it).** Find every place that states this connection, with the table in step 1 of [`remove-relation`](../remove-relation/SKILL.md): facts, rules on the from-term, domain and range, the inverse relation. Several rules can belong to one connection ("only" and "exactly one"); a change of meaning must leave them consistent with each other.

- **Not found:** show the closest matches, also in the reverse direction, and point to `/define-relation`.
- **Only inherited or inferred:** show where it is stated, and offer to change it there, with what else that affects.
- **"Is a" (`rdfs:subClassOf`):** that is the place of a term in the hierarchy. Continue with `change-term` for the from-term.
- **The change is to remove it:** continue with `remove-relation`.

**Step 1 (one pair or all).** Sort the change by what it belongs to:

| Belongs to | Changes | Who is affected |
|------------|---------|-----------------|
| The relation itself (the property) | ID, label, definition, level, status, domain, range, "at most one" everywhere (`owl:FunctionalProperty`) | **Every pair that uses it** |
| This connection | Rules on the from-term, a fact, the to-term in a rule, the `:level` on an `owl:hasValue` rule | This pair, and the terms below the from-term |

If the change belongs to the relation itself and other pairs use it, list them and offer both ways as alternatives in step 4:
- **for all pairs;**
- **only for this pair**, with a relation of its own, usually an `rdfs:subPropertyOf` the old one. Say what that costs: one more relation, and rules on one of the two do not hold for the other by themselves. Say which rules move and which stay, and test on the copy what still follows. A new relation gets `:status :DRAFT` until the user sets it to CONFIRMED in step 6.

A level for one pair alone works only for `owl:hasValue` rules; on a "some" or "only" rule it hides the arrow (guide, "What the diagram draws").

**Step 1 (changed meaning).** If the change is about every or some, can or must, only, how many, or other ends, ask what the description leaves open, with the questions in step 3b of [`define-relation`](../define-relation/SKILL.md). Say the new relation back in one plain sentence.

**Step 2 (try it).** A new ID changes the property in rules, facts, chains, subproperties and inverses, and in the arrow keys of the layout files. If there is an inverse (`:owns` and `:ownedBy`), propose a matching name for it, marked as your addition. An arrow that gets another kind or another end ("only" → "some") is a new arrow for the diagram, so its old route is lost; say so.

**Step 3 (impact).** Read also the UAT items that name the inverse or both terms. An item that uses the relation between other terms is impacted only if the change affects all pairs. A wider domain or range concludes less than before, a narrower one concludes more; show one example.

**Step 4 (show and ask).** Show the relation before and after as one plain sentence each, the other pairs that change with it, and the arrows per level that are new, changed or gone.

**Step 6 (validate, status).** The status belongs to the relation itself, not to one pair. If other pairs use it, name them in the question, because CONFIRMED then counts for them too.
