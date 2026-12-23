# 0032 · Start scripts with live reload

- **Status:** done
- **Scope:** system
- **Captured:** 2026-12-23
- **Spec:** [spec 0032](../specs/0032-start-scripts-with-live-reload/spec.md)

## Original idea

2026-12-23, 11:47:

> move the 20_run_all_UAT.sh and 21_run_all_E2E.sh files to a scripts folder.
>
> Create a 12_run_UserManual2Ontology.sh script for 
> tools/env/with-env.sh - -- node prototypes/usermanual2ontology-workbench/src/server.ts

2026-12-23, 11:56:

> Make the 10_run_OntologyEditor.sh universal.
>
> by default it shall run the DEV-mode
> if it receives the PRD argument, then it runs it as the current 10_run_OntologyEditor.sh.
>
>
> Do the same with 11_run_DomainAiExpert.sh and 12_run_UserManual2Ontology.sh
>
> Add comments to the scripts and explain the function of the optional parameter.

2026-12-23, 12:15:

> Rename the "PRD" to "no-live-reload".

## Q&A log

### 2026-12-23 · implement · Q1
**Asked by:** Claude
**Q:** `12_dev_OntologyEditor.sh` then does the same as `10_run_OntologyEditor.sh` without `PRD`. Shall I remove it?
**Options offered:** yes (recommended) · no
**A:** "yes, remove the old 12_dev_OntologyEditor.sh script"
**Effect:** The script is removed (FR-1). Spec 0027 keeps its text, because it is history.

### 2026-12-23 · implement · Q2
**Asked by:** Claude
**Q:** Shall I open the two pull requests to `main`, one for the renames and scripts and one for the prototype?
**Options offered:** both (recommended)
**A:** "merge OntologyEditor to main. I want to work on the UserManual2Ontology more locally."
**Effect:** Spec 0032 covers the two apps. The prototype and its start script stay on the user's computer.
