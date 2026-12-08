---
name: change-term
description: Change an existing term of the active ontology - rename its ID, or change its label, synonyms, definition, level, status, rules or UATs. Shows the impact, including the affected UATs, changes only after the user approves, lets the user validate the result in the diagram editor or the file, and then asks whether to set the status to CONFIRMED. Use when the user runs /change-term or asks to rename, reword, move to another level or otherwise change an existing class or individual of the ontology.
argument-hint: <name of the term> "<description of the expected change>"
---

Change this term of the active ontology: $ARGUMENTS

The first part is the term, the rest is the expected change. A name of several words may be in quotes. If it is unclear where the name ends, say how you split it.

Read the [steps of `add-statement`](../add-statement/SKILL.md) and the [modelling guide](../add-statement/modelling-guide.md) first. "Rules that hold throughout" applies here too; the files change only in step 5. The user decides twice: before the change (step 4) and after looking at the result (step 6). Start question labels with `change-term`.

## 1. Find the term and understand the change
Find the active ontology as in step 1 of `add-statement`. Match the name against IDs (the part of the IRI after `#`), labels and synonyms.

- **Not found:** show the closest matches and point to `/define-term`. Several matches: ask which one.
- **It is a relation:** continue with the `change-relation` skill.
- **No change given:** show the term as it is now (ID, label, synonyms, definition, level, status, rules, relations, UAT items) and ask what should change.
- **Already so:** say it, show it, and stop.

Save the record `<dir>/statements/NNNN-slug.md` as in step 2 of `add-statement`, quoting the input as `/change-term <what they typed>`.

What the parts mean:

| Change | What to know |
|--------|--------------|
| ID | "Rename" means the ID, and the label with it if both are the same word. Offer "label only" in step 4 unless the user was explicit. An ID has no spaces ("Power BI" → `:PowerBI`). If the new ID exists already, this would merge two terms: stop and ask |
| Label, synonym, definition | No logical effect. If a new definition says something the rules do not, or contradicts them, show it and ask whether the rules should follow |
| Level | No logical effect, but it decides from which level on the term and its arrows are drawn, and what the domain expert tells at that level |
| Status | `:EXCLUDED` is more than a label: the domain expert and the UATs ignore the term and every triple that mentions it, while the diagram still draws it |
| Rules, parent class, class or individual | Changes the meaning. Check the fit as in step 4 of `add-statement`, and if there are several sensible models, work out alternatives as in its step 5 |
| UATs | The ontology may stay as it is. A new expected answer must be one the ontology gives |

Change only what was asked. If something else should follow, such as a definition that uses the old name, propose it and mark it as your addition.

## 2. Try it on a copy
Copy `ontology.owl.ttl`, its layout files (`ontology.owl.ttl.L<n>.json`), `UAT/` and `reasoner/` to a temporary folder outside the repo, and make the change there.

**For a new ID, replace the whole name only:** `:Team` must not touch `:TeamLead`, and `…#Team` in a layout file ends at a quote or a space. Cover:
- `ontology.owl.ttl`: every use, also in lists (`owl:oneOf`, `owl:members`, `owl:distinctMembers`), and the comments;
- the layout files: shapes, frames, grids, and the arrows, whose keys contain the IDs of both ends and of the relation. Without this the diagram loses the positions;
- `UAT/` and `reasoner/`, including the texts in `mutations.yaml`;
- checks, tests and fixtures in the repo that read **this** ontology (search `tools/` and `apps/` for the ID).

Then replace the new ID by the old one in the changed ontology and compare with the original: only the approved texts may differ. Other ontology directories with the same term stay as they are; mention them.

## 3. Find the impact
**UATs.** Look at each item, not each file. An item is impacted if one of these holds:
1. **It fails.** Run every file in `UAT/`, as it was before the change, against the original and against the changed copy, and compare. An item that failed before is not impacted; report it separately.
2. **It passes, but no longer fits:** its text uses the old name, it asks about what changed, or its `level` is below the new level of the term, so that a live run may hide the term. Offline, a question only checks that its terms exist, and levels are ignored.

For each, propose what happens to it: new name, new wording, new level, new expected answer, or removal. Never change an expected answer only to make the item pass; say what it protected. If the meaning changes, propose 1 to 3 new items as in step 5 of `add-statement`. Run the adapted items and the files in `reasoner/` against the copy.

**Everything else:** rules and relations that use the term, definitions and labels of other terms that mention it, statements that name it, arrows that appear, change or disappear per level, and what follows now or no longer follows, with an example from the domain.

## 4. Show the impact and ask
Show in the chat, before asking:
- **the change**, before → after, leaving out what stays:

  | | Before | After |
  |-|--------|-------|

- **the impacted UATs**, or "none":

  | UAT file | Item | What it asks or states | Why impacted | What happens to it |
  |----------|------|------------------------|--------------|--------------------|

- **everything else** from step 3, in short, and the other files that change;
- the alternatives, if there are any, with a recommendation.

Then ask with AskUserQuestion, naming the term, the change and the number of UAT items in the question:
- **Change it.** With alternatives, one option for each.
- **Change it in a new MAJOR version**, only if an already committed item (it is in the file in `git show HEAD:<file>`) fails with the change. The version rules in `data/README.md` ask for this, so recommend it, and describe "Change it" as an exception to the rule.
- **Cancel:** nothing changes.

Anything the user types instead is a change request: record it under `## Refinements`, go back to step 2 and ask again.

**Cancel:** set the record to `WITHDRAWN`, with the impact found, and stop.

## 5. Apply it
1. For a new MAJOR version, copy the directory first, make the copy active, update the paths `data/README.md` names, move the record to the copy, and do everything below there.
2. Keep a copy of every file you will change in a temporary folder, to be able to go back. Do not use git for that: the directory may hold uncommitted work. If a file changed since step 2, apply the change to the current file instead of overwriting it.
3. Make exactly the approved change. **The status stays as it is**, unless the change is about the status. Keep the `# Statement NNNN` comments; add this number where it helps ("Statement 0003, names from statement 0014").
4. Adapt the UAT items in their own files; the file names stay. New items go into `UAT/uat-statement-NNNN-slug.yaml`.
5. Run `./20_run_all_UAT.sh --offline <dir>`, and `npm run test:tools` if an ID changed or the directory has a `reasoner/` folder. If something fails that was not in the approved impact, restore the copies, add it to the impact and go back to step 4.
6. Keep a second copy of the changed files as they are now, for step 6.

## 6. Let the user validate
Show what changed, with the table of step 8 of `add-statement`, the UAT result, and where to look:
- **in the file:** a link to each changed place in `ontology.owl.ttl`, with the line;
- **in the diagram:** `./10_run_OntologyEditor.sh <dir>/ontology.owl.ttl`, the level to choose and what to look for there. If an ID changed and the editor is already open, the user must **reload the browser page without saving the layout first**: the open page still has the old layout, and saving it would overwrite the renamed one.

Then ask, with the current status in the question, and say that there is no hurry: the user can look first and answer later.

| Status now | Options |
|------------|---------|
| Not `:CONFIRMED` | **Keep, and set to CONFIRMED** / **Keep, leave the status as it is** / **Undo the change** |
| `:CONFIRMED`, none is used, or the change was about the status | **Keep** / **Undo the change** |

Do not recommend CONFIRMED: only the user can say that the term was reviewed. Anything typed instead is a change request: record it under `## Refinements` and go back to step 2, starting from the files as they are now.

Before you act on the answer, compare the files with the second copy of step 5. The user may have edited them or saved the layout while looking. Those edits stay: name them, and if they touch the ontology or the UATs, run the UATs again.

- **Keep:** set `:status :CONFIRMED` on the term only if the user chose it. Set the record to `CONFIRMED` in both cases: it says that the change was accepted, not that the term was. Run the UATs once more.
- **Undo:** restore the files from the first copy, and remove what step 5 created. In a file the user edited meanwhile, take back only your own change. After a new MAJOR version, make the old directory active again and ask before deleting the new one. Set the record to `WITHDRAWN`.
- **No answer yet:** the record stays `DRAFT`. Say that the change is in the files.

## 7. Finish
In the record, put the impact under `## Conflicts`, the alternatives or "None: the user named the change" under `## Alternatives`, and fill in `## Proposed UATs`, `## Decision` and `## Result`, with before → after for each change and for the status. The words of older statements stay as they are. If the change makes one of them wrong, set it to `REPLACED by NNNN`; if only a part, add "Partly changed by NNNN: <what>" to its `## Result`. A new name alone does neither.

Then finish as in step 9 of `add-statement`.
