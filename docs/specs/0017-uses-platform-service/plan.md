# Plan 0017 · Show which PlatformServices ProductTeams and Engineers use

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-07

## Approach
One property is added to the ACME ontology v4.0, and two definitions are reworded. The existing tooling finds and runs the new UAT set and reasoner checks by itself (spec 0015), so the only new code is one test file and a small script it starts.

1. **The property.** `:usesPlatformService` goes directly after `:creates`, next to the relations it is built from. Its domain is a union, which the editor draws as one arrow per class (spec 0016). The Engineer arrow appears from level 3 because the class `:Engineer` has level 3. The inference of FR-2 is a property chain, `( :creates :createdWith )`, the same construct `:nextStep` already uses.
2. **The UAT set and reasoner checks.** These are new YAML files in the ontology directory, plus one mutation that removes the chain.
3. **The arrow test (FR-6).** Two rules limit where it can live: the editor's tests do not read `data/` (plan 0001), and `tools/` never imports app code (ADR-1022). It follows the pattern of ADR-1022. The editor gets a test-support script that receives the file and property from its caller, runs the editor's own reader and level filter, and prints the arrows as JSON. A test in `tools/ontology/` starts it as a child process with the ACME path. Nothing under the editor's `src/` changes.

All of this except the new test file was tried on a scratch copy on 2026-12-07:
- The arrows are the ones of AC-5 at every level.
- The new UAT set passes offline (5 of 5), and so do the three existing sets and the new reasoner checks.
- Without the chain, the two True statements fail.
- `check:departments`, `check:workload-budget` and `check:personal-engineer-budget` pass.
- The comparison with commit `0a62f8d` shows only the new property and the two definitions.

## Alternatives considered
- **Arrow test inside the editor (Vitest) that reads `data/`:** the least code, but the app would depend on one ontology's path and content. ADR-1022 rejected this for the domain-ai-expert. Not chosen.
- **Arrow test in the editor on a copy of the ontology:** the copy can drift, and FR-6 asks for the committed ontology. Not chosen.
- **Test in `tools/` that imports the editor's reader:** breaks the rule that tools import no app code. Not chosen.
- **Playwright test of the real editor:** slow, not part of `npm test`, and spec 0016 already tests the drawing. Not chosen.
- **Two properties, one per user class:** gives the same two arrows, but splits one relation, and "who uses this service?" would need both. Not chosen.
- **A permanent test against commit `0a62f8d` (AC-4):** it would fail on the next intended edit of the ontology, and CI may not have that commit. The comparison is run once, in T6. Only the rules that must stay true are tested permanently.

## Components and files
`V4` = `data/ontology-acme-analytical-platform-v4.0`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `V4/ontology.owl.ttl` | changed | The property and the two definitions |
| `V4/UAT/uat-0017-uses-platform-service.yaml` | new | The UAT set (FR-7) |
| `V4/UAT/README.md` | changed | A row for the new file |
| `V4/reasoner/inferences-0017.yaml` | new | The offline checks (FR-8) |
| `V4/reasoner/mutations.yaml` | changed | `M4-0017-no-chain` |
| `apps/ontology-diagram-editor/test/support/print-arrows.ts` | new | Prints the arrows of one property at each level |
| `apps/ontology-diagram-editor/CLAUDE.md` | changed | One line: `tools/ontology/` starts this script |
| `tools/ontology/uses-platform-service.test.mjs` | new | AC-1, AC-3, the lasting part of AC-4, AC-5, the README row of AC-6 |
| `tools/ontology/run-all-uat.test.mjs` | changed | Its exact list of v4.0 UAT files gets the new file |
| `tools/ontology/README.md` | changed | A row for the new test |

Not touched: `ontology.owl.ttl.L1.json` to `L4.json`, which hold uncommitted changes of the user.

## Data and interfaces

### Turtle
After the `:creates` block:
```turtle
# Who uses the services (spec 0017). Defined by the chain for reasoners; other use can be stated directly.
# OWL 2 DL: never make :usesPlatformService functional, inverse-functional, irreflexive, asymmetric or
# disjoint, and never use it in a cardinality restriction.
:usesPlatformService a owl:ObjectProperty ;
    rdfs:label "uses platform service"@en ;
    skos:definition "A ProductTeam or an Engineer uses a PlatformService to create, manage or use PlatformResources. Creating a PlatformResource with a PlatformService is one way of using it; other use can be stated directly."@en ;
    rdfs:domain [ a owl:Class ; owl:unionOf ( :ProductTeam :Engineer ) ] ;
    rdfs:range :PlatformService ;
    owl:propertyChainAxiom ( :creates :createdWith ) ;
    :level 1 ;
    :status :CONFIRMED .
```
The chain stays on its own line, because the mutation removes exactly that line.

Reworded definitions (language tags stay as they are):
- `:PlatformService`: "Service of the platform to be used by ProductTeams **and Engineers** to create/manage/use PlatformResources."
- `:allowsCreating`: "A PlatformService lets ProductTeams **and Engineers** create PlatformResources of a kind."

### UAT set
The header comments follow `uat-0013`. Every item uses the default level 3.

| Id | Input | Expected | Reference (given ⇒ claim) | `requiredIris` |
|----|-------|----------|---------------------------|----------------|
| `Q1-who-uses-services` | Who uses PlatformServices, and what for? | answer | – | `:usesPlatformService`, `:PlatformService` |
| `S1-product-team-uses` | A ProductTeam that creates a PlatformResource with a PlatformService uses that PlatformService. | True | `_:t a :ProductTeam`, `_:t :creates _:r`, `_:r a :PlatformResource`, `_:r :createdWith _:s`, `_:s a :PlatformService` ⇒ `_:t :usesPlatformService _:s` | `:usesPlatformService` |
| `S2-engineer-uses` | An Engineer that creates a PlatformResource with a PlatformService uses that PlatformService. | True | as S1, with `_:e a :Engineer` | `:usesPlatformService` |
| `S3-platform-team-uses` | A PlatformTeam uses a PlatformService. | False | `_:t a :PlatformTeam`, `_:s a :PlatformService` ⇒ `_:t :usesPlatformService _:s` | `:PlatformTeam`, `:usesPlatformService` |
| `O1-services-of-a-real-team` | Which PlatformServices does the Customer Insights team use? | not covered | – | – |

### Reasoner checks (`inferences-0017.yaml`)
| Id | Given ⇒ claim | Expected |
|----|---------------|----------|
| `I1-member-of-team-that-uses` | `_:e a :Engineer`, `_:e :memberOf _:t`, `_:t a :ProductTeam`, `_:t :usesPlatformService _:s` ⇒ `_:e :usesPlatformService _:s` | Unknown |
| `I2-product-team-no-facts` | `_:t a :ProductTeam`, `_:s a :PlatformService` ⇒ `_:t :usesPlatformService _:s` | Unknown |
| `I3-through-inverses` | `_:r :createdBy _:t`, `_:s :allowsCreating _:r` ⇒ `_:t :usesPlatformService _:s` | True |

I3 goes slightly beyond FR-8. It shows that FR-2 also holds when the facts are stated in the other direction.

Mutation `M4-0017-no-chain`: on `UAT/uat-0017-uses-platform-service.yaml`, remove `"    owl:propertyChainAxiom ( :creates :createdWith ) ;\n"`; `mustFail: [S1-product-team-uses, S2-engineer-uses]`.

### `print-arrows.ts`
```
node apps/ontology-diagram-editor/test/support/print-arrows.ts <file.ttl> <property IRI>
```
Uses `readOntology` (ontology-reader) and `LEVELS`, `visibleGraph` (diagram-model), through their public entry points. Prints one JSON object with the keys `1` to `4`. Each value is a list of `{ source, label, target }` for the edges with `kind === "property"` and `definedBy` equal to the given IRI. Exit code 0. A missing argument, or a file that is missing or does not parse, gives exit code 1 and a message on stderr.

### One-time comparison for AC-4
Every blank node in the ontology is used at most once as an object, so each one can be compared by its content. Save this as `compare.mjs` outside the repo and run it from the repo root:
```js
import fs from "node:fs";
import { createRequire } from "node:module";
const N3 = createRequire(`${process.cwd()}/package.json`)("n3");
const load = (file) => {
  const quads = new N3.Parser().parse(fs.readFileSync(file, "utf8"));
  const bySubject = Map.groupBy(quads, (q) => q.subject.value);
  const nested = new Set(quads.filter((q) => q.object.termType === "BlankNode").map((q) => q.object.value));
  const term = (t) => t.termType !== "BlankNode" ? t.id
    : `[${(bySubject.get(t.value) ?? []).map((q) => `${q.predicate.value} ${term(q.object)}`).sort().join(" ; ")}]`;
  return quads.filter((q) => !nested.has(q.subject.value)).map((q) => `${term(q.subject)} | ${q.predicate.value} | ${term(q.object)}`);
};
const minus = (a, b) => { const rest = [...b]; return a.filter((s) => { const i = rest.indexOf(s); if (i >= 0) rest.splice(i, 1); return i < 0; }); };
const [before, after] = process.argv.slice(2).map(load);
for (const s of minus(before, after)) console.log(`- ${s}`);
for (const s of minus(after, before)) console.log(`+ ${s}`);
```
```sh
git show 0a62f8d:data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl > <tmp>/before.ttl
node <tmp>/compare.mjs <tmp>/before.ttl data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl
```
Expected: 2 lines with `-` (the old definitions) and 10 with `+` (the new definitions, and 8 statements about `:usesPlatformService`).

## Architecture impact
- **System level:** none. No app, library, dataset, contract, dependency edge or base environment variable changes. The ontology directory is not a registered dataset (ADR-1022, ADR-1024).
- **App level:** none. `print-arrows.ts` is test support and belongs to no component.
- **Components added/changed:** none.
- **New dependencies between components:** none.
- **ADRs:** none new. The arrow test applies [ADR-1022](../../architecture/adr/1022-uat-sets-beside-the-ontology-run-through-the-app-command.md) points 2 and 3 (paths come from the caller, the app runs as a child process) to the editor. Editing v4.0 in place follows the version rules of [ADR-1024](../../architecture/adr/1024-one-directory-per-ontology-version-gated-by-its-uats.md).
- **App environment variables:** none.
- **New languages:** none.

## Verification map
`T` = `tools/ontology/uses-platform-service.test.mjs`, part of `npm run test:tools` and `npm test`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | T › "AC-1: the property, its label, domain, range, level and status" |
| AC-2 | `S1-product-team-uses` and `S2-engineer-uses`, run offline by `ontology-uat.test.mjs`; `I3-through-inverses` |
| AC-3 | T › "AC-3: the three definitions name ProductTeam and Engineer" |
| AC-4 | The one-time comparison above (result recorded in T6); T › "AC-4: usesPlatformService stays within OWL 2 DL" (none of the listed characteristics, in no cardinality restriction) |
| AC-5 | T › "AC-5: the editor's arrows at levels 1 to 4" |
| AC-6 | `./20_run_all_UAT.sh --offline data/ontology-acme-analytical-platform-v4.0`; `run-all-uat.test.mjs` › "--offline <v4.0> runs only that directory"; T › "AC-6: the UAT README lists the set" |
| AC-7 | `npm test`: `ontology-uat.test.mjs` › "reasoner/ checks pass (golden files and mutations, offline)", with `inferences-0017.yaml` and `M4-0017-no-chain` |
| AC-8 | `git diff 0a62f8d --exit-code -- data/ontology-acme-analytical-platform-v4.0/UAT/uat-001[013]-*.yaml`; the command of AC-6; `npm run check:departments`, `npm run check:workload-budget`, `npm run check:personal-engineer-budget` |

## Risks and mitigations
- The user's uncommitted layout changes are lost or changed → no task opens the editor on the real files or writes to them. T1 records their checksums and T6 compares them.
- The layout changes end up in the commit for this spec, because `/bb-git-workflow:finish` commits everything → T6 reports it, and the user decides before finishing.
- Claude's live answers vary, so a live item can fail although the ontology is right → the rule of the UAT README applies: run the single item again with `--only`.
- A later refactor of the editor breaks `print-arrows.ts` → the editor's type check covers `test/support/`, and `npm test` runs the script.

## Out of scope for this plan
- The non-goals of the spec, in particular placing the new arrows in the saved layouts.
- The live UAT run, which is the user's acceptance step.
