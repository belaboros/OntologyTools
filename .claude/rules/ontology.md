---
paths:
  - "data/ontology-*/**"
  - "tools/ontology/**"
  - "scripts/20_run_all_UAT.sh"
---

# Ontologies and their UATs

- Ontologies live one version per ONTOLOGY_DIRECTORY, `data/ontology-<slug>-v<MAJOR>.<MINOR>/` (`ontology.owl.ttl`, diagram files, `UAT/`, optional `reasoner/`); the `ontology-uat` pre-commit hook runs the UATs of staged directories offline, and a UAT broken on purpose means a new MAJOR directory. Layout and version rules: "Ontology directories" in `data/README.md` (spec 0015, ADR-1024)
- Run UATs: `./scripts/20_run_all_UAT.sh [--offline] [--pick] [ONTOLOGY_DIRECTORY …]` (default live against Claude; `--offline` free). The ACME UATs: `data/ontology-acme-analytical-platform-v4.0/UAT/README.md` (ADR-1022)
- Check the ACME ontology (default v4.0) against spec 0010: `npm run check:departments [-- --ontology <file>]` (plan 0010; `--v3 <file>` is an alias)
- Check the ACME ontology against spec 0011 (WorkloadBudget): `npm run check:workload-budget [-- --ontology <file>]` (plan 0011)
- Check the ACME ontology against spec 0013 (PersonalEngineerBudget): `npm run check:personal-engineer-budget [-- --ontology <file>]` (plan 0013)
