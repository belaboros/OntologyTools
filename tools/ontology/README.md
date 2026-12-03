# tools/ontology

Checks that an ontology file says what its spec asks for (ADR-0020). Each check is a plain Node script, run from the repo root, with no build step. It parses Turtle with N3.js (a root devDependency).

| Script | What it checks | Run |
|--------|----------------|-----|
| [check-promotion-steps.mjs](check-promotion-steps.mjs) | `acme-analytical-platform-v4.owl.ttl` against spec [0005](../../docs/specs/0005-environment-promotion-steps/spec.md): AC-1 … AC-7 (AC-8 removed, idea 0005 Q18), including that v3 is unchanged and every v3 statement is kept | `npm run check:promotion-steps [-- [--v4 <file>] [--v3 <file>]]` |
| [check-departments.mjs](check-departments.mjs) | `acme-analytical-platform-v3.owl.ttl` against spec [0010](../../docs/specs/0010-departments-and-lab-budget/spec.md): AC-1 … AC-9 (departments, team membership, the CollectiveLabBudget). It checks structure, IRIs, the two synonyms and that the scope notes exist, never the wording. AC-1 compares with the subjects of v3 at commit `689b1f0` ([fixtures/acme-v3-subjects-689b1f0.json](fixtures/acme-v3-subjects-689b1f0.json)) | `npm run check:departments [-- --v3 <file>]` |
| [turtle.mjs](turtle.mjs) | Shared helpers: load a Turtle file (errors name the file and line), SHA-256, blank-node signatures for comparing triples across files, RDF lists | imported by the checks |

Each check prints one `PASS AC-n` or `FAIL AC-n: …` line per acceptance criterion and a summary. Exit codes: `0` all pass, `1` a check failed (also a missing or unparsable file), `2` usage error.

## Tests

`npm run test:tools` (also part of `npm test`) runs `tools/**/*.test.mjs` with `node:test`. The test of `check-promotion-steps` runs the check on v4 and on altered copies of it (AC-9). `acme-v5.test.mjs` checks that `acme-analytical-platform-v5.owl.ttl` parses and holds the `drawAs` declaration and annotations of spec [0006](../../apps/ontology-diagram-editor/docs/specs/0006-draw-containers-from-annotation/spec.md) FR-14 (AC-14). It pins nothing else, so the ontology files can be edited by hand (idea 0006 Q30).

The test of `check-departments` runs the check on v3 and on three altered copies of it (spec 0010, AC-10). `uat-0010.test.mjs` runs the UAT set of spec 0010 ([data/ontology-acme-analytical-platform/UAT/](../../data/ontology-acme-analytical-platform/UAT/README.md)) through the domain-ai-expert eval command with `--offline`: the app's reasoner checks every item's IRIs and reference verdicts on v3, with no API key and no network call (AC-11, AC-12, ADR-0022).

`data/ontology-acme-analytical-platform/` is now committed (ADR-0016, ADR-0022), so the v3 suites run in CI and fail, rather than skip, when a file is missing. The suites of files that are still absent from git (v4 for `check-promotion-steps`, v5 for `acme-v5.test.mjs`) are **skipped** with a message naming the missing file.
