// The UAT of spec 0013 without Claude (AC-10, AC-11, ADR-1022): starts the domain-ai-expert eval command with
// --offline and the UAT and ontology paths, so the app's reasoner checks every item's IRIs and reference verdicts.
// No API key is passed and no network is used. The ACME folder is committed, so nothing skips.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { README, ROOT, V3, runOffline as runEval, uatBlocks as blocksOf } from "./uat-offline.mjs";

const UAT_REL = "data/ontology-acme-analytical-platform/UAT/uat-0013-personal-engineer-budget.yaml";
const UAT = path.join(ROOT, UAT_REL);

const runOffline = ({ golden = UAT, ontology = V3 } = {}) => runEval({ golden, ontology });
const uatBlocks = () => blocksOf(UAT);

const TOPICS = [
  { id: "Q1-what-is-learning-budget", words: [/PersonalEngineerBudget/, /LearningBudget/, /who provides/, /to whom/] },
  { id: "Q2-what-it-pays-for", words: [/PersonalEngineerBudget/, /pay for/] },
  { id: "Q3-team-vs-personal", words: [/TeamPlatformResource/, /PersonalPlatformResource/] },
  { id: "Q4-why-not-promoted", words: [/promoted from LAB to DEV/, /ProductTeam reuse/] },
  { id: "Q5-runs-out", words: [/runs out/, /period ends/, /leave my department/] },
  { id: "Q6-platform-team-engineer", words: [/PlatformTeam/, /PersonalEngineerBudget/] },
];
const STATEMENTS = [
  { id: "S1-learning-budget-is-budget", input: "A PersonalEngineerBudget is a Budget.", overall: "True" },
  { id: "S2-pays-for-lab", input: "A PersonalEngineerBudget pays for LAB.", overall: "True" },
  { id: "S3-personal-is-team-resource", input: "A PersonalPlatformResource is a TeamPlatformResource.", overall: "False" },
  { id: "S4-personal-resource-promoted", input: "A PersonalPlatformResource can be promoted from LAB to DEV.", overall: "False" },
  { id: "S5-workload-budget-pays-personal", input: "A WorkloadBudget can pay for a PersonalPlatformResource.", overall: "False" },
  { id: "S6-engineer-is-team", input: "An Engineer is a Team.", overall: "False" },
];

/** Rows 7–12 of the plan's reasoner findings (the split, and what the open world leaves Unknown, NFR), and I7–I8 (idea Q34). */
const INFERENCES = `# ontology: acme-analytical-platform-v3.owl.ttl
- id: I1-engineer-not-product-team
  kind: statement
  input: An Engineer is a ProductTeam.
  expect: { overall: "False", parts: ["False"] }
  reference:
    - given: ["_:e a :Engineer"]
      claim: ["_:e a :ProductTeam"]
- id: I2-funded-is-team-resource
  kind: statement
  input: A FundedPlatformResource is a TeamPlatformResource.
  expect: { overall: "True", parts: ["True"] }
  reference:
    - given: ["_:r a :FundedPlatformResource"]
      claim: ["_:r a :TeamPlatformResource"]
- id: I3-pays-for-personal-types
  kind: statement
  input: What a budget pays for as a personal resource is a PersonalPlatformResource, and the budget a PersonalEngineerBudget.
  expect: { overall: "True", parts: ["True"] }
  reference:
    - given: ["_:b :paysForPersonalResource _:r"]
      claim: ["_:b a :PersonalEngineerBudget", "_:r a :PersonalPlatformResource"]
- id: I4-paid-by-inverse
  kind: statement
  input: The PersonalEngineerBudget that pays for a resource pays for it as a personal resource.
  expect: { overall: "True", parts: ["True"] }
  reference:
    - given: ["_:r :paidByPersonalEngineerBudget _:b"]
      claim: ["_:b :paysForPersonalResource _:r"]
- id: I5-product-team-owner-open-world
  kind: statement
  input: A PlatformResource owned by a ProductTeam is a TeamPlatformResource.
  expect: { overall: "Unknown", parts: ["Unknown"] }
  reference:
    - given: ["_:r a :PlatformResource", "_:r :ownedBy _:t", "_:t a :ProductTeam"]
      claim: ["_:r a :TeamPlatformResource"]
- id: I6-platform-department-personal-budget
  kind: statement
  input: A PlatformDepartment can hold a PersonalEngineerBudget.
  expect: { overall: "Unknown", parts: ["Unknown"] }
  reference:
    - given: ["_:d a :PlatformDepartment", "_:b a :PersonalEngineerBudget"]
      claim: ["_:d :hasBudget _:b"]
- id: I7-workload-budget-pays-personal
  kind: statement
  input: A WorkloadBudget pays for a PersonalPlatformResource through paysForPersonalResource.
  expect: { overall: "False", parts: ["False"] }
  reference:
    - given: ["_:b a :WorkloadBudget", "_:r a :PersonalPlatformResource"]
      claim: ["_:b :paysForPersonalResource _:r"]
- id: I8-collective-budget-pays-personal
  kind: statement
  input: A CollectiveLabBudget pays for a PersonalPlatformResource through paysForPersonalResource.
  expect: { overall: "False", parts: ["False"] }
  reference:
    - given: ["_:b a :CollectiveLabBudget", "_:r a :PersonalPlatformResource"]
      claim: ["_:b :paysForPersonalResource _:r"]
`;
const INFERENCE_IDS = [
  "I1-engineer-not-product-team", "I2-funded-is-team-resource", "I3-pays-for-personal-types", "I4-paid-by-inverse",
  "I5-product-team-owner-open-world", "I6-platform-department-personal-budget", "I7-workload-budget-pays-personal",
  "I8-collective-budget-pays-personal",
];

describe("UAT 0013 offline (AC-10, AC-11)", () => {
  let dir;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "uat-0013-"));
  });

  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("parses and covers FR-10: the six questions, the six statements and the out-of-scope item", () => {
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
    const o1 = blocks.get("O1-learning-budget-balance") ?? "";
    assert.match(o1, /kind: out-of-scope/);
    assert.match(o1, /How much is left on my LearningBudget\?/);
  });

  it("passes offline on v3: every item PASS, exit 0", () => {
    const { code, out } = runOffline();
    assert.equal(code, 0, out);
    for (const id of uatBlocks().keys()) assert.match(out, new RegExp(`^PASS ${id}$`, "m"));
    assert.doesNotMatch(out, /^FAIL/m);
  });

  it("fails without FundedPlatformResource ⊑ TeamPlatformResource, naming S4-personal-resource-promoted", () => {
    const text = fs.readFileSync(V3, "utf8");
    const line = ":FundedPlatformResource rdfs:subClassOf :TeamPlatformResource .\n";
    assert.equal(text.split(line).length, 2, "v3 has the sub-class link on one line, once");
    const altered = path.join(dir, "no-funded-team.ttl");
    fs.writeFileSync(altered, text.replace(line, ""));
    const { code, out } = runOffline({ ontology: altered });
    assert.equal(code, 1, out);
    assert.match(out, /^FAIL S4-personal-resource-promoted — verdict Unknown/m);
  });

  it("fails and names a missing UAT file", () => {
    const missing = path.join(dir, "missing-uat.yaml");
    const { code, out } = runOffline({ golden: missing });
    assert.equal(code, 1, out);
    assert.match(out, /missing-uat\.yaml/);
  });

  it("infers the split offline", () => {
    const golden = path.join(dir, "inferences.yaml");
    fs.writeFileSync(golden, INFERENCES);
    const { code, out } = runOffline({ golden });
    assert.equal(code, 0, out);
    for (const id of INFERENCE_IDS) assert.match(out, new RegExp(`^PASS ${id}$`, "m"));
  });

  it("is listed in the UAT README with its live command", () => {
    const readme = fs.readFileSync(README, "utf8");
    assert.ok(readme.includes("[uat-0013-personal-engineer-budget.yaml](uat-0013-personal-engineer-budget.yaml)"), "README lists the file");
    const live = `tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- --golden ${UAT_REL} --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl --pass-rate 100`;
    assert.ok(readme.includes(live), "README holds the live command");
  });
});
