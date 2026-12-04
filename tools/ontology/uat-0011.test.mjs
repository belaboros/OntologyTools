// The UAT of spec 0011 without Claude (AC-5 reasoner part, AC-10, AC-11, ADR-1022): starts the domain-ai-expert
// eval command with --offline and the UAT and ontology paths, so the app's reasoner checks every item's IRIs and
// reference verdicts. No API key is passed and no network is used. The ACME folder is committed, so nothing skips.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { README, ROOT, V3, runOffline as runEval, uatBlocks as blocksOf } from "./uat-offline.mjs";

const UAT_REL = "data/ontology-acme-analytical-platform/UAT/uat-0011-workload-budget.yaml";
const UAT = path.join(ROOT, UAT_REL);

const runOffline = ({ golden = UAT, ontology = V3 } = {}) => runEval({ golden, ontology });
const uatBlocks = () => blocksOf(UAT);

const TOPICS = [
  { id: "Q1-why-workload-budget", words: [/WorkloadBudget/, /LAB to DEV/] },
  { id: "Q2-who-allocates", words: [/allocates/, /how long/i, /renewed/] },
  { id: "Q3-lab-which-budget", words: [/LAB/, /CollectiveLabBudget/] },
  { id: "Q4-runs-out", words: [/runs out/] },
  { id: "Q5-approval1", words: [/Approval1/, /WorkloadBudget/] },
];
const STATEMENTS = [
  { id: "S1-workload-budget-is-budget", input: "A WorkloadBudget is a Budget.", overall: "True" },
  { id: "S2-pays-for-dev", input: "A WorkloadBudget pays for DEV.", overall: "True" },
  { id: "S3-pays-for-lab", input: "A WorkloadBudget pays for LAB.", overall: "True" },
  { id: "S4-platform-department-workload-budget", input: "A PlatformDepartment can hold a WorkloadBudget.", overall: "False" },
  { id: "S5-promoted-resource-has-budget", input: "A PlatformResource promoted from LAB to DEV has a WorkloadBudget.", overall: "True" },
];

/** The inferences through :FundedPlatformResource that the reasoner must make (AC-5, plan 0011). */
const INFERENCES = `# ontology: acme-analytical-platform-v3.owl.ttl
- id: I1-stated-budget-funds
  kind: statement
  input: A PlatformResource with a WorkloadBudget is a FundedPlatformResource.
  expect: { overall: "True", parts: ["True"] }
  reference:
    - given: ["_:r a :PlatformResource", "_:r :hasWorkloadBudget _:b", "_:b a :WorkloadBudget"]
      claim: ["_:r a :FundedPlatformResource"]
- id: I2-pays-for-resource-funds
  kind: statement
  input: A PlatformResource that a budget pays for is funded, and the budget is a WorkloadBudget.
  expect: { overall: "True", parts: ["True"] }
  reference:
    - given: ["_:b :paysForResource _:r"]
      claim: ["_:r a :FundedPlatformResource", "_:b a :WorkloadBudget"]
- id: I3-funded-is-platform-resource
  kind: statement
  input: A FundedPlatformResource is a PlatformResource.
  expect: { overall: "True", parts: ["True"] }
  reference:
    - given: ["_:r a :FundedPlatformResource"]
      claim: ["_:r a :PlatformResource"]
`;

describe("UAT 0011 offline (AC-5, AC-10, AC-11)", () => {
  let dir;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "uat-0011-"));
  });

  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("parses and covers FR-11: the five topics, the five statements and the out-of-scope item", () => {
    assert.equal(fs.readFileSync(UAT, "utf8").split("\n")[0], "# ontology: acme-analytical-platform-v3.owl.ttl");
    const blocks = uatBlocks();
    for (const t of TOPICS) {
      assert.match(blocks.get(t.id) ?? "", /kind: question/, t.id);
      for (const w of t.words) assert.match(blocks.get(t.id), w, `${t.id} input`);
    }
    for (const s of STATEMENTS) {
      const block = blocks.get(s.id) ?? "";
      assert.match(block, /kind: statement/, s.id);
      assert.ok(block.includes(`input: ${s.input}`), `${s.id} input`);
      assert.ok(block.includes(`expect: { overall: "${s.overall}", parts: ["${s.overall}"] }`), `${s.id} expect`);
    }
    const o1 = blocks.get("O1-workload-budget-balance") ?? "";
    assert.match(o1, /kind: out-of-scope/);
    assert.match(o1, /How much is left on a resource's WorkloadBudget\?/);
  });

  it("passes offline on v3: every item PASS, exit 0", () => {
    const { code, out } = runOffline();
    assert.equal(code, 0, out);
    for (const id of uatBlocks().keys()) assert.match(out, new RegExp(`^PASS ${id}$`, "m"));
    assert.doesNotMatch(out, /^FAIL/m);
  });

  it("fails without allValuesFrom :ProductDepartment on :WorkloadBudget, naming S4-platform-department-workload-budget", () => {
    const text = fs.readFileSync(V3, "utf8");
    const line = "        [ a owl:Restriction ; owl:onProperty :budgetOf ; owl:allValuesFrom :ProductDepartment ; :level 3 ; :status :CONFIRMED ] ,\n";
    assert.equal(text.split(line).length, 2, "v3 has the restriction on one line, once");
    const altered = path.join(dir, "no-all-values-from.ttl");
    fs.writeFileSync(altered, text.replace(line, ""));
    const { code, out } = runOffline({ ontology: altered });
    assert.equal(code, 1, out);
    assert.match(out, /^FAIL S4-platform-department-workload-budget — verdict Unknown/m);
  });

  it("fails and names a missing UAT file", () => {
    const missing = path.join(dir, "missing-uat.yaml");
    const { code, out } = runOffline({ golden: missing });
    assert.equal(code, 1, out);
    assert.match(out, /missing-uat\.yaml/);
  });

  it("infers FundedPlatformResource offline", () => {
    const golden = path.join(dir, "inferences.yaml");
    fs.writeFileSync(golden, INFERENCES);
    const { code, out } = runOffline({ golden });
    assert.equal(code, 0, out);
    for (const id of ["I1-stated-budget-funds", "I2-pays-for-resource-funds", "I3-funded-is-platform-resource"]) {
      assert.match(out, new RegExp(`^PASS ${id}$`, "m"));
    }
  });

  it("is listed in the UAT README with its live command", () => {
    const readme = fs.readFileSync(README, "utf8");
    assert.ok(readme.includes("[uat-0011-workload-budget.yaml](uat-0011-workload-budget.yaml)"), "README lists the file");
    const live = `tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- --golden ${UAT_REL} --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl --pass-rate 100`;
    assert.ok(readme.includes(live), "README holds the live command");
  });
});
