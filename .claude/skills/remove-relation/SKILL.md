---
name: remove-relation
description: Remove a relation between two terms of the active ontology, together with the UATs that depend on it. Lists the impacted UATs and everything else that would change, and removes only after the user approves. Use when the user runs /remove-relation or asks to delete, drop or disconnect a relation between classes or individuals of the ontology.
argument-hint: <from-term> <relation> <to-term>
---

Remove this relation from the active ontology: $ARGUMENTS

The three parts are the term it starts from, the relation and the term it points to. A name of several words may be in quotes. If it is unclear where a name ends, say how you split it. If a part is missing, list the relations that match the rest and ask which one.

Read the [steps of `add-statement`](../add-statement/SKILL.md) and the [modelling guide](../add-statement/modelling-guide.md) first. "Rules that hold throughout" applies here too, with one difference: there is nothing to model, so the user approves **once**, in step 4, after seeing the exact change. Start question labels with `remove-relation`.

## 1. Find the relation
Find the active ontology as in step 1 of `add-statement`. Match the three names against IRIs, labels and synonyms, then find every place that states this connection:

| Stated as | Remove |
|-----------|--------|
| A fact between two individuals | That fact |
| Rules on the from-term (`some`, `only`, `hasValue`, cardinality) that point to the to-term | All of them, not only the one drawn as an arrow |
| Domain and range | The property, if this pair is its only use. If it is used elsewhere too, the domain and range |
| Domain or range as an `owl:unionOf` | The term from the union, if that removes only this pair. A union on both ends stands for every combination: show which other pairs would go too, and ask |
| The same connection through the inverse relation | That as well |

Remove the **connection**, not the relation everywhere: `:ownedBy` stays as long as other terms use it. Both terms always stay.

Stop and explain, without changing anything, if:
- **it does not exist:** show the closest matches, also in the reverse direction;
- **it is only inherited or inferred** ("Dashboard owned by ProductTeam" comes from PlatformResource): show where it is stated, and offer to remove it there, with what else that affects;
- **it is "is a" (`rdfs:subClassOf`):** that is the place of a term in the hierarchy. Point to `/change-term`.

Then save the record `<dir>/statements/NNNN-slug.md` as in step 2 of `add-statement`, quoting the input as `/remove-relation <what they typed>`.

## 2. Try it on a copy
Remove the connection from a copy of the ontology outside the repo. Then look for what it leaves behind:
- **The property itself:** if nothing uses it any more, remove it too, with its inverse if that is unused as well, and rules, chains and subproperties that make no sense without it. If one of these still says something on its own, ask.
- **Definitions and comments** that still describe the connection: propose the new wording.
- **Does it still follow?** Claim the connection on the copy (guide, "Trying things out"). If it is still `True`, another axiom implies it: go back to step 1 with that one.
- **Side effects:** what followed before and no longer does, for the terms below the from-term too. A smaller union as domain or range concludes *more* than before; show an example.

## 3. Find the impacted UATs
Look at each item, not each file. An item is impacted if one of these holds:
1. **It fails.** Run every file in `UAT/` against the original and against the copy, and compare. An item that already failed before is not impacted; report it separately.
2. **It passes, but is about the removed connection.** Read the items that name the relation, its inverse or both terms. Offline, a question only checks that its terms exist, so "Who owns a PlatformResource?" still passes when nothing answers it any more. An item that expects `Unknown` can pass for the wrong reason too.

An item that uses the same relation between other terms is not impacted.

Run the files in `reasoner/`, if there are any, in the same way. A mutation in `reasoner/mutations.yaml` is impacted if a text it removes is gone or it names an impacted UAT item.

## 4. Show the impact and ask
Show in the chat, before asking:
- **the relation** in one plain sentence, and the statement it came from (number and exact words);
- **the impacted UATs**, or "none":

  | UAT file | Item | What it asks or states | Expected | Why impacted |
  |----------|------|------------------------|----------|--------------|

  Mark an item that also tests something else ("What does a ProductTeam use the platform for?" when only `shares` goes), and say what is no longer tested without it;
- **the exact change** in the ontology: the Turtle that goes, texts before → after, and the arrows that disappear from the diagram;
- **what no longer follows**, with an example from the domain;
- a warning if no UAT would be left: the commit hook blocks such a directory.

Then ask with AskUserQuestion, naming the relation and the number of UAT items in the question:
- **Remove** the relation and the impacted UATs.
- **Remove in a new MAJOR version**, only if an impacted item is already committed (it is in the file in `git show HEAD:<file>`). The version rules in `data/README.md` ask for this: the old directory stays as it is, the change goes into a copy. Recommend it in that case.
- **Cancel:** nothing changes.

Never recommend removing only because the user asked for it: if the impact is larger than the request suggests, say so. Anything the user types instead, such as keeping or rewording a UAT, is a change request: record it under `## Refinements`, go back to step 2 and ask again.

## 5. Remove, or cancel
**Cancel:** set the record to `WITHDRAWN`, with the impact found. The ontology, the UATs and the other statements stay untouched.

**Remove:**
1. For a new MAJOR version, copy the directory first, make the copy active, update the paths `data/README.md` names, and do everything below there, with the record moved to the copy.
2. Copy `ontology.owl.ttl`, `UAT/` and `reasoner/` to a temporary folder, to be able to go back. Do not use git for that: the directory may hold uncommitted work.
3. Make exactly the approved change in `ontology.owl.ttl`. Remove a `# Statement NNNN` comment only if nothing is left below it.
4. Delete the impacted items from their UAT files, and a file only when it has no item left. Correct header comments that mention a deleted item. Delete or update impacted entries in `reasoner/`.
5. Leave the layout files (`ontology.owl.ttl.L<n>.json`) alone: the diagram editor drops the arrows that are gone.
6. Run `./20_run_all_UAT.sh --offline <dir>`, and `npm run test:tools` if the directory has a `reasoner/` folder. If an item fails that was not on the approved list, restore the copies, add it to the list and ask again. Never delete it silently.

**Update the statements**, so that `/add-statement` does not count the removed relation as still valid. The user's words stay as they are.
- Nothing of the old statement is left in the ontology: set it to `REPLACED by NNNN`.
- Part of it is left: it stays `CONFIRMED`. Add "Partly removed by NNNN: <what>" to its `## Result`.

In the new record, set `CONFIRMED`, put the impact under `## Conflicts`, "None: a removal" under `## Alternatives` and `## Proposed UATs`, and fill in `## Decision` and `## Result`, with the removed Turtle and the removed UAT items in full, so that the removal can be undone by hand.

## 6. Finish
Show what was removed, with the table of step 8 of `add-statement`, and the UAT result. Name a term that is no longer connected to anything. Then finish as in step 9 of `add-statement`; suggest `/define-relation` if the relation is to be replaced by another one.
