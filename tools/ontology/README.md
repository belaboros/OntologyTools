# tools/ontology

Checks that an ontology file says what its spec asks for (ADR-0020). Each check is a plain Node script, run from the repo root, with no build step. It parses Turtle with N3.js (a root devDependency).

| Script | What it checks | Run |
|--------|----------------|-----|
| [check-promotion-steps.mjs](check-promotion-steps.mjs) | `acme-analytical-platform-v4.owl.ttl` against spec [0005](../../docs/specs/0005-environment-promotion-steps/spec.md): AC-1 … AC-8, including that v3 is unchanged and every v3 statement is kept | `npm run check:promotion-steps [-- [--v4 <file>] [--v3 <file>]]` |
| [turtle.mjs](turtle.mjs) | Shared helpers: load a Turtle file (errors name the file and line), SHA-256, blank-node signatures for comparing triples across files, RDF lists | imported by the checks |

The check prints one `PASS AC-n` or `FAIL AC-n: …` line per acceptance criterion and a summary. Exit codes: `0` all pass, `1` a check failed (also a missing or unparsable file), `2` usage error.

## Tests

`npm run test:tools` (also part of `npm test`) runs `tools/**/*.test.mjs` with `node:test`. The test of `check-promotion-steps` runs the check on v4 and on altered copies of it (AC-9).

`data/ontology-acme-analytical-platform/` is git-ignored (ADR-0016, idea 0005 Q13), so in CI and fresh clones that suite is **skipped** with a message naming the missing file. Run it where the file exists; once the folder is committed, CI runs it too.
