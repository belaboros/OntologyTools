# Sample user manuals: Maple Court

Three short, invented user manuals with mis-alignments planted on purpose, and the ontology built from them. **They are fictional and made for educational purposes**: Maple Court, the clubs and all rules do not exist, and nothing here is advice on keeping pets. They are part of [UserManual2Ontology](../../prototypes/usermanual2ontology-workbench/README.md), an application that builds an ontology from user manuals and checks the manuals against it.

| File | What it is |
|------|------------|
| [manuals/dog-owners-user-manual.md](manuals/dog-owners-user-manual.md) | Written by a dog club |
| [manuals/cat-owners-user-manual.md](manuals/cat-owners-user-manual.md) | Written by a group of cat friends |
| [manuals/house-rules.md](manuals/house-rules.md) | Written by the management of a block of flats |
| [expected-findings.md](expected-findings.md) | The answer key: every planted mis-alignment, look-alikes that are fine, and the parts to exclude |
| [test-questions.md](test-questions.md) | Questions with expected answers, and a what-if exercise about the pets of guests |
| [ontology.owl.ttl](ontology.owl.ttl) | The ontology, built and approved by a person in the application |
| [decisions.json](decisions.json) | The decision on every statement, and the changes made by hand |
| [extraction.json](extraction.json) | The statements the application proposes, checked against the manuals |
| [claude-answer.json](claude-answer.json) | Claude's original answer |

**Give Claude only the `manuals/` folder.** The other files contain the answers.

Each manual reads as if its author had never seen the other two. When you change a manual, update the quotes in the answer key and the affected questions in the same change. Do not repair a mis-alignment in a manual: a repaired version belongs in a separate copy.

The manuals, the answer key and the test questions are edited by hand. The application writes the ontology and the three JSON files, so do not edit those by hand: the next change in the application overwrites `ontology.owl.ttl`. While the application is a prototype, this folder is not a registered dataset and has no contract.
