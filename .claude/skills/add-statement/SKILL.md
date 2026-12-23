---
name: add-statement
description: Add a plain-language statement to the active ontology. Use when the user states a fact or rule about the domain that should become part of it.
argument-hint: <ontology statement, in your own words>
---

Add this statement to the active ontology: $ARGUMENTS

The user knows the domain, not necessarily ontology modelling. Explain in everyday words first, with an example from their domain, and name the OWL construct after that. Put the explanations in the chat, not only in files: saved chats are the material for teaching later (idea 0020).

Read [modelling-guide.md](modelling-guide.md) before step 3. It has the modelling patterns, what the reasoner can and cannot conclude, and how to write and test UATs.

**Rules that hold throughout**
- The user's exact words are never edited. A refinement is added below them.
- `ontology.owl.ttl` and `UAT/` change only in step 7, after the user has picked. Everything before that is tried on a copy.
- Claims about what "follows" or "contradicts" come from a reasoner run, or are marked as your own reading.
- Log every question, the options and the answer in the statement's `## Q&A log` right after the answer. This log takes the place of an idea's Q&A log for modelling questions.
- Do not commit unless the user asks.

## 1. Find the active ontology
Read `directory` in `.active-ontology.json`. If the file is missing or the directory no longer exists, follow the `set-active-ontology` skill first, then continue. Name the active ontology in your first message. If no statement was given, ask for one.

## 2. Save the statement as a DRAFT
Create `<dir>/statements/NNNN-slug.md` from [statement-template.md](statement-template.md), with the next free number and `Status: DRAFT`. Paste the words verbatim.

If the text holds several independent statements, save one file each and take them through steps 3–8 one at a time, in order. Keep parts together when one makes no sense without the other.

## 3. Understand it
Read `ontology.owl.ttl` and the files in `UAT/`. From the older statements, read only the status, the words and the notes on later changes:

```bash
awk 'FNR==1{p=1} /^## /{p=/^## (Original statement|Refinements)/} p||/Partly (changed|removed) by/' <dir>/statements/[0-9]*.md
```

Ignore REPLACED and WITHDRAWN ones. Open a statement in full only if it shares a term with the new one and its words and the ontology do not explain why it was modelled that way, or if it clashes with the new one (step 4). Do not read all of them in full: they are long, and there are more each time.

Then write down, for the user:
- the concepts, relations and rules in the statement, and which terms already exist (same label, synonym or meaning: reuse, do not duplicate);
- what is ambiguous in a way that changes the model: every or some, at least one or exactly one, can or must, only, one kind or several.

Ask only about an ambiguity that the alternatives in step 5 cannot show side by side.

## 4. Check the fit
Compare the statement with the existing statements and the ontology. Test what can be tested with the reasoner (guide, "Trying things out"). Classify the result:

| Result | Meaning |
|--------|---------|
| **Fits** | Nothing disagrees |
| **Already there** | It is stated or follows already |
| **Not aligned** | No logical contradiction, but a different term for the same thing, a different level of detail, an overlap, or a stricter or looser rule |
| **Contradicts** | Both cannot hold |

- **Fits:** say so in one line and go on.
- **Already there:** show the triples or the reasoning chain. Offer to add only UATs, to refine the statement, or to withdraw it.
- **Not aligned or contradicts:** resolve it before modelling.
  1. Show both sides: the new statement; each existing statement it clashes with (number and exact words); the ontology parts involved (short Turtle excerpts with a plain reading). Explain with one concrete example why they disagree.
  2. Offer the ways out that make sense here, each with what would change and which UATs would break: refine the new statement (give one or two concrete rewordings), change or replace an existing statement and its model, keep both by separating them (a subclass, an exception, a different term), or withdraw the new statement. The user can always write their own wording.
  3. Record the conflict and the choice in `## Conflicts`. A new wording goes into `## Refinements`; then repeat step 4 with it. If an existing statement is replaced, set its status to `REPLACED by NNNN` only on approval in step 8.
  4. While it is unresolved, change nothing in the ontology.

## 5. Propose alternatives and UATs
**Alternatives:** 2 to 4 that really differ in meaning or consequences, not in naming. If only one is sensible, say why and offer just that one. For each:
- a short name, and the idea in plain words;
- the Turtle it adds or changes;
- what a reasoner can then conclude, and what it cannot;
- what it costs: complexity, what becomes harder to say later, existing UATs that would break.

Apply each alternative to its own copy of the ontology and check that it parses, causes no inconsistency and passes the existing UATs. Compare them in a small table and recommend one, with the reason.

**UATs:** 3 to 6 in the user's language, each with the expected answer and what it protects. Cover: the statement itself, something that follows from it, something it forbids (if it forbids anything), and something that stays open (expected `Unknown`) where people easily assume more. Run them against the copies and show the result per alternative: a UAT that gives different answers is the clearest way to show how the alternatives differ.

Save the alternatives and the UATs in the statement's file.

## 6. Let the user pick
Ask with AskUserQuestion in one round: one question for the alternative (recommended first), one multi-select question for the UATs (split it in two if there are more than 4). The full text must already be in the chat; the dialog only names the options. Offer "change the statement" in words: the user can type it as a free answer, and you return to step 4.

Only offer UATs the picked alternative can pass. If a picked UAT does not fit the picked alternative, say so and ask. If no UAT was picked and the directory has none, say that the commit hook blocks a directory without a UAT.

## 7. Apply it
1. Copy `<dir>/ontology.owl.ttl` and `<dir>/UAT/` to a temporary folder, to be able to go back. Do not use git for that: the directory may hold uncommitted work.
2. Edit `ontology.owl.ttl`: follow its naming, order and comments. New terms get `rdfs:label` and `skos:definition`, and `:level` and `:status :DRAFT` if the ontology has those annotations. Put `# Statement NNNN` above each new block. Leave everything else as it is.
3. Write the picked UATs to `<dir>/UAT/uat-statement-NNNN-slug.yaml`.
4. Run `./scripts/20_run_all_UAT.sh --offline <dir>`. Fix your own mistakes. If a UAT that existed before now fails, the change is breaking: do not edit that UAT; go to step 4 with it. If the user still wants the change, follow the version rules in `data/README.md` (a new MAJOR directory) and make that directory active.

## 8. Show the change and get approval
Show what changed, from a comparison with the copy of step 7, leaving out empty rows:

| Kind | New | Changed (before → after) | Removed |
|------|-----|--------------------------|---------|
| Statements | | | |
| Concepts (classes) | | | |
| Terms (labels, synonyms, definitions) | | | |
| Relations (object properties) | | | |
| Attributes (datatype properties) | | | |
| Individuals | | | |
| Rules and axioms (restrictions, disjointness, chains, …) | | | |
| UATs | | | |

Below it: each new rule in one plain sentence, what now follows that did not before, and the UAT result. Then ask:
- **Approve:** set the statement to `CONFIRMED`, the terms this statement added to `:status :CONFIRMED` (if used) and any replaced statement to `REPLACED by NNNN`; fill in `## Decision` and `## Result`; run the UATs once more.
- **Change the statement:** restore the copies of step 7, add the new wording to `## Refinements` and go to step 4.
- **Pick another alternative:** restore the copies and go to step 6.
- **Withdraw:** restore the copies and set the status to `WITHDRAWN`. The file stays.

Restoring also removes a UAT file or directory that step 7 created. If the user stops without deciding, leave the statement as DRAFT and say what is in the ontology.

## 9. Finish
Report the statement's file and status. If `<dir>/statements/README.md` says to save the chat, do it as described there. Suggest the next `/add-statement`.
