# Prototype: UserManual2Ontology, option A (workbench)

A prototype to judge the user experience, not the application. The application gets its own spec and lives in `apps/`.

Start it from the root of the repo, then open http://127.0.0.1:5190:

    ./12_run_UserManual2Ontology.sh                   # a saved code change shows at once
    ./12_run_UserManual2Ontology.sh no-live-reload    # without live reload

- **Input:** the Markdown files in `data/user-manuals-maple-court/manuals`. These manuals are fictional and made for educational purposes. Pass another folder as the argument to read other manuals.
- **Output:** beside the `manuals` folder, so for Maple Court in `data/user-manuals-maple-court/`: `ontology.owl.ttl`, `decisions.json` (the decisions), `extraction.json` (the checked proposals) and `claude-answer.json` (what Claude answered). For a folder with another name, they go into that folder itself. They are in git, so a change in the app shows as a change of these files.
- **Cost:** only "Let Claude read ..." calls Claude. It uses `CLAUDE_MODEL` from the environment. Everything else is local and free.
- **Selection:** a click on a box or an arrow in the picture, or on a known word in a manual, selects it in all four panes (`src/select.ts`). Strong yellow says what it is, light yellow mentions it, "?" marks a word with more than one meaning. Escape clears the selection.
- **Own statements:** "Add a statement" adds a concept, an instance or a term that is still open, a relation between two concepts (with the name of its other side), a synonym, a property with type and unit, or a rule with limits (`src/add.ts`). It starts as DRAFT.
- **Editing:** "Edit" in a statement or beside the selection changes the main word, synonyms, kind, definition, description, limits, properties and relations (`src/edit.ts`, fields in `src/forms.ts`). The name in the file (`:Pet`) stays. "Remove" and "Make it a synonym" (`src/merge.ts`) also work for approved elements: they show first which statements change. A change to an approved element waits for the ontology reviewer while the approved version stays.
- **Move to a description:** a button in the bar above the picture (after a click on an arrow) and beside each relation in a statement. It turns the relation into free text in the description of another relation or concept, with its passage from the manual (`src/move.ts`). The relation leaves the statement, and a statement that says nothing else leaves the ontology. One "Undo" takes everything back.
- **Open terms:** a term that may be a concept or an instance is a `skos:Concept` in the file and a dashed box with "?" in the picture. The ontology reviewer can approve it only after somebody has chosen.
- **Definition and description:** the definition is one sentence (`skos:definition`). The description is free text (`rdfs:comment`). If it disagrees with the ontology, the ontology wins.
- **Roles:** at login one chooses ontology editor, ontology reviewer, or both. With both, all actions show at once: first Approve and Reject, then the editing ones. Proposing and approving stay two steps, and one may approve own proposals.
- **Levels:** every concept, instance, relation, property and rule has a `:level`: 1 core, 2 basic, 3 detailed, 4 technical. It is set in the Edit window. Until then it has the level Claude gave to its statement. Every single arrow has its own level too, also "is a". Until it is set, the arrow has the level of its relation, and "is a" shows with its boxes. In the file it is an `owl:Axiom` annotation, or an `rdf:Statement` between two concepts, which are only connected by domain and range. The ontology editor does not read these yet. The level buttons in the picture follow the ontology editor (its spec 0002): a level also shows the lower ones, and an arrow shows only from its own level on and never before both its boxes. "This proposal" shows every level. After a decision, the next statement of the shown level opens.
- **Way of working:** `way` in `decisions.json` names the screen. Options B (guided questions) and C (growing map) can be added in `LAYOUT` in `src/view.ts` on the same data.

What it leaves out: real accounts, branches and merge checks, checking a finished manual against the ontology (mode 3), and two people editing at the same moment (the last one to save wins).
