// The UAT of spec 0010 without Claude (AC-11, AC-12, ADR-0022): starts the domain-ai-expert eval command with
// --offline and the UAT and ontology paths, so the app's reasoner checks every item's IRIs and reference
// verdicts. No API key is passed and no network is used. The ACME folder is committed, so nothing skips.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const EVAL = path.join(ROOT, "apps/domain-ai-expert/src/eval/main.ts");
const DATA = path.join(ROOT, "data/ontology-acme-analytical-platform");
const V3 = path.join(DATA, "acme-analytical-platform-v3.owl.ttl");
const UAT_REL = "data/ontology-acme-analytical-platform/UAT/uat-0010-departments-and-lab-budget.yaml";
const UAT = path.join(ROOT, UAT_REL);
const README = path.join(DATA, "UAT/README.md");

/** Runs the eval command offline, with no ANTHROPIC_API_KEY in its environment. */
function runOffline({ golden = UAT, ontology = V3 } = {}) {
  const env = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };
  const r = spawnSync(process.execPath, [EVAL, "--offline", "--golden", golden, "--ontology", ontology], { cwd: ROOT, encoding: "utf8", env });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

/** The UAT items as raw text blocks keyed by id; the app's golden schema parses them in the offline run. */
function uatBlocks() {
  const text = fs.readFileSync(UAT, "utf8");
  return new Map(
    text
      .split(/^- id: /m)
      .slice(1)
      .map((block) => [block.split("\n")[0].trim(), block]),
  );
}

const TOPICS = [
  { id: "Q1-why-budget", words: [/budget/i, /LAB/] },
  { id: "Q2-how-budget-works", words: [/CollectiveLabBudget/, /valid/i, /share/i, /runs out/i] },
  { id: "Q3-kinds-of-budget", words: [/kinds of budget/i] },
  { id: "Q4-experimentation", words: [/experimentation/] },
  { id: "Q5-team-department", words: [/ProductTeam/, /departments/i] },
];
const STATEMENTS = [
  { id: "S1-platform-team-is-product-team", input: "A PlatformTeam is a ProductTeam.", overall: "False" },
  { id: "S2-product-team-in-analytical", input: "A ProductTeam can belong to the AnalyticalDepartment.", overall: "False" },
  { id: "S3-platform-department-lab-budget", input: "A PlatformDepartment can hold a CollectiveLabBudget.", overall: "False" },
  { id: "S4-product-team-in-product-department", input: "A ProductTeam belongs to a ProductDepartment.", overall: "True" },
];

describe("UAT 0010 offline (AC-11, AC-12)", () => {
  let dir;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "uat-0010-"));
  });

  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("parses and covers FR-11: the five topics, the four statements and the out-of-scope item", () => {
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
    const o1 = blocks.get("O1-budget-balance") ?? "";
    assert.match(o1, /kind: out-of-scope/);
    assert.match(o1, /current balance of a department's budget/);
  });

  it("passes offline on v3: every item PASS, exit 0", () => {
    const { code, out } = runOffline();
    assert.equal(code, 0, out);
    for (const id of uatBlocks().keys()) assert.match(out, new RegExp(`^PASS ${id}$`, "m"));
    assert.doesNotMatch(out, /^FAIL/m);
  });

  it("fails on v3 without both AllDisjointClasses, naming S1-platform-team-is-product-team", () => {
    const text = fs.readFileSync(V3, "utf8");
    const disjoint = /\[\] a owl:AllDisjointClasses ;\s*owl:members \( :(ProductTeam :PlatformTeam|PlatformDepartment :ProductDepartment) \) \./g;
    assert.equal(text.match(disjoint)?.length, 2, "v3 has both AllDisjointClasses");
    const altered = path.join(dir, "no-disjoint.ttl");
    fs.writeFileSync(altered, text.replace(disjoint, ""));
    const { code, out } = runOffline({ ontology: altered });
    assert.equal(code, 1, out);
    assert.match(out, /^FAIL S1-platform-team-is-product-team — verdict Unknown/m);
  });

  it("fails and names a missing UAT file", () => {
    const missing = path.join(dir, "missing-uat.yaml");
    const { code, out } = runOffline({ golden: missing });
    assert.equal(code, 1, out);
    assert.match(out, /missing-uat\.yaml/);
  });

  it("has the live command in the UAT README", () => {
    const live = `tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- --golden ${UAT_REL} --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl --pass-rate 100`;
    assert.ok(fs.readFileSync(README, "utf8").includes(live), "README holds the live command");
  });
});
