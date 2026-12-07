// Tests of the reasoner checks of one ONTOLOGY_DIRECTORY (spec 0015 FR-16, AC-18 fixture cases): offline-only
// golden files and mutations in reasoner/, run on copies of the mini fixture. No API key, no network.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyMutation, runReasonerChecks } from "./reasoner-checks.mjs";
import { failedItems } from "./uat-offline.mjs";

const MINI = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures/ontology-dirs/ontology-mini-v1.0");
const DISJOINT = "[] a owl:AllDisjointClasses ; owl:members ( :Dog :Cat ) .";

const temps = [];
/** A copy of the mini fixture; `mutations` (YAML text) replaces its reasoner/mutations.yaml when given. */
function mini(mutations) {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), "reasoner-checks-"));
  temps.push(parent);
  const dir = path.join(parent, "ontology-mini-v1.0");
  fs.cpSync(MINI, dir, { recursive: true });
  if (mutations !== undefined) fs.writeFileSync(path.join(dir, "reasoner/mutations.yaml"), mutations);
  return dir;
}
after(() => temps.forEach((t) => fs.rmSync(t, { recursive: true, force: true })));

const failures = (results) => results.filter((r) => !r.ok);
const mutation = (remove, mustFail = "[S1-dog-is-cat]") => `- id: M9-test\n  uat: UAT/uat-mini.yaml\n  remove:\n    - ${JSON.stringify(remove)}\n  mustFail: ${mustFail}\n`;

describe("failedItems", () => {
  it("reads the ids of the FAIL lines", () => {
    assert.deepEqual(failedItems("PASS A\nFAIL B — verdict Unknown\nFAIL C\nxFAIL D\n"), ["B", "C"]);
  });
});

describe("applyMutation", () => {
  it("removes each text that occurs exactly once, and reports a text that does not", () => {
    assert.deepEqual(applyMutation("a X b Y c", ["X", "Y"]), { text: "a  b  c", problems: [] });
    assert.deepEqual(applyMutation("a X X", ["X", "Z"]).problems, ["text 1 of remove occurs 2 times in ontology.owl.ttl (expected once)", "text 2 of remove occurs 0 times in ontology.owl.ttl (expected once)"]);
  });
});

describe("runReasonerChecks (AC-18)", () => {
  it("passes on the mini fixture: one golden file and one mutation, both ok", () => {
    const results = runReasonerChecks(mini());
    assert.equal(results.length, 2, JSON.stringify(results));
    assert.deepEqual(failures(results), []);
  });

  it("reports a mutation whose text does not occur, naming it and 'update or delete'", () => {
    const [f] = failures(runReasonerChecks(mini(mutation(":Horse a owl:Class ."))));
    assert.match(f?.message ?? "", /mutation M9-test: text 1 of remove occurs 0 times in ontology\.owl\.ttl \(expected once\); update or delete this mutation/);
  });

  it("reports a mutation whose removal leaves its mustFail item passing", () => {
    const [f] = failures(runReasonerChecks(mini(mutation(':Animal a owl:Class ; rdfs:label "Animal"@en .'))));
    assert.match(f?.message ?? "", /mutation M9-test: S1-dog-is-cat still passes without the removed text/);
  });

  it("passes a mutation written with the real disjointness text", () => {
    assert.deepEqual(failures(runReasonerChecks(mini(mutation(DISJOINT)))), []);
  });

  it("reports an unparsable mutations.yaml", () => {
    const [f] = failures(runReasonerChecks(mini("- id: [unclosed\n")));
    assert.match(f?.message ?? "", /reasoner\/mutations\.yaml: /);
  });

  it("reports a mutation without the required fields", () => {
    const [f] = failures(runReasonerChecks(mini("- id: M1\n  uat: UAT/uat-mini.yaml\n")));
    assert.match(f?.message ?? "", /reasoner\/mutations\.yaml: .*remove/);
  });

  it("reports a mutation whose uat file does not exist", () => {
    const yaml = mutation(DISJOINT).replace("UAT/uat-mini.yaml", "UAT/missing.yaml");
    const [f] = failures(runReasonerChecks(mini(yaml)));
    assert.match(f?.message ?? "", /mutation M9-test: .*UAT\/missing\.yaml/);
  });

  it("reports a golden file that fails offline", () => {
    const dir = mini();
    fs.writeFileSync(path.join(dir, "reasoner/inferences.yaml"), fs.readFileSync(path.join(dir, "reasoner/inferences.yaml"), "utf8").replaceAll('"True"', '"False"'));
    const [f] = failures(runReasonerChecks(dir));
    assert.match(f?.message ?? "", /reasoner\/inferences\.yaml failed: I1-dog-is-animal/);
  });

  it("returns nothing for a directory without reasoner/", () => {
    const dir = mini();
    fs.rmSync(path.join(dir, "reasoner"), { recursive: true });
    assert.deepEqual(runReasonerChecks(dir), []);
  });
});
