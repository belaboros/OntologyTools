---
name: set-active-ontology
description: Show the ontologies under data/ and let the user pick the active one, which /add-statement, /define-term, /define-relation, /change-term, /change-relation and /remove-relation then change. Use when the user runs /set-active-ontology, asks which ontologies there are or which one is active, or wants to switch to another ontology.
argument-hint: "[ontology directory or part of its name]"
---

Set the active ontology. Requested (may be empty): $ARGUMENTS

The active ontology is stored in `.active-ontology.json` at the repo root: `{ "directory": "data/ontology-<slug>-v<MAJOR>.<MINOR>" }`. The file is git-ignored, because it is one person's working choice.

1. **List.** Run `node tools/ontology/ontology-dirs.mjs list` from the repo root. Only these directories can be picked; other folders under `data/` do not follow the layout in `data/README.md`. If there are none, say so and stop.
2. **Show** them as a numbered table: directory, the `rdfs:label` of the ontology, the number of named classes, object and datatype properties, statements (`statements/NNNN-*.md`) and UAT files. Mark the one that is active now. If `node tools/ontology/ontology-dirs.mjs validate <dir>…` reports a problem, show it in the table; it does not prevent picking (a new ontology has no UAT yet).
3. **Pick.**
   - The request matches exactly one directory: take it without asking.
   - It matches none or several: say so, and ask.
   - No request: ask, even if one is already active. With only one directory, take it and say so.

   Ask with AskUserQuestion when there are 2 to 4 candidates. With more, ask for a number from the table. If the user asked only what is available or active, answer and change nothing.
4. **Store** the choice in `.active-ontology.json`, replacing the file.
5. **Report** the active ontology and suggest `/add-statement <statement>`, `/define-term <name> [description]`, `/define-relation <name> [description]`, `/change-term <name> "<change>"`, `/change-relation <from-term> "<relation>" <to-term> "<change>"` or `/remove-relation <from-term> <relation> <to-term>`.
