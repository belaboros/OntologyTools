// Tests of the spec 0013 check (AC-9, ADR-1020). The ACME folder is committed (ADR-1022), so a missing v3
// is a failure here, not a reason to skip.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SCRIPT = path.join(ROOT, "tools/ontology/check-personal-engineer-budget.mjs");
const V3 = path.join(ROOT, "data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl");

/** Runs the check CLI and returns its exit code and combined output. */
function runCheck(args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8" });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

describe("check-personal-engineer-budget (spec 0013, AC-9)", () => {
  let dir;
  let text;

  /** Writes v3 with `from` replaced by `to` (which must occur exactly once), and returns the file path. */
  function alteredCopy(name, from, to) {
    assert.equal(text.split(from).length, 2, `${name}: the text to replace must occur exactly once in v3`);
    const file = path.join(dir, `${name}.ttl`);
    fs.writeFileSync(file, text.replace(from, to));
    return file;
  }

  /** Writes v3 with `turtle` appended, and returns the file path. */
  function appendedCopy(name, turtle) {
    const file = path.join(dir, `${name}.ttl`);
    fs.writeFileSync(file, `${text}\n${turtle}\n`);
    return file;
  }

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "personal-engineer-budget-"));
    text = fs.readFileSync(V3, "utf8");
  });

  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("passes on v3", () => {
    const { code, out } = runCheck([]);
    assert.equal(code, 0, out);
    for (let n = 1; n <= 8; n++) assert.match(out, new RegExp(`PASS AC-${n}\\b`));
  });

  it("fails AC-3 without the AllDisjointClasses of the two resource kinds", () => {
    const from = "[] a owl:AllDisjointClasses ;\n    owl:members ( :TeamPlatformResource :PersonalPlatformResource ) .\n";
    const file = alteredCopy("no-disjoint-kinds", from, "");
    const { code, out } = runCheck(["--v3", file]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-3 .*AllDisjointClasses/);
  });

  it("fails AC-3 with the ProductTeam restriction on :ownedBy back on :PlatformResource", () => {
    const file = appendedCopy(
      "product-team-on-platform-resource",
      ':PlatformResource rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductTeam ] .',
    );
    const { code, out } = runCheck(["--v3", file]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-3 .*:ownedBy with owl:onClass :ProductTeam/);
  });

  it("fails AC-5 with paysForEnvironment hasValue :DEV on :PersonalEngineerBudget", () => {
    const file = appendedCopy(
      "personal-budget-pays-dev",
      ":PersonalEngineerBudget rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :paysForEnvironment ; owl:hasValue :DEV ] .",
    );
    const { code, out } = runCheck(["--v3", file]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-5 .*owl:hasValue :DEV/);
  });

  it("fails AC-6 without the AllDisjointClasses of the budget kinds", () => {
    const from = "[] a owl:AllDisjointClasses ;\n    owl:members ( :CollectiveLabBudget :WorkloadBudget :PersonalEngineerBudget ) .\n";
    const file = alteredCopy("no-disjoint-budgets", from, "");
    const { code, out } = runCheck(["--v3", file]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-6 .*AllDisjointClasses .*:CollectiveLabBudget :WorkloadBudget :PersonalEngineerBudget/);
  });

  it("fails and names the file when v3 is missing", () => {
    const missing = path.join(dir, "missing.ttl");
    const { code, out } = runCheck(["--v3", missing]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-1 .*missing\.ttl: cannot read/);
    for (let n = 2; n <= 8; n++) assert.match(out, new RegExp(`FAIL AC-${n} +not run: .*missing\\.ttl did not load`));
  });

  it("exits 2 on a bad command line", () => {
    assert.equal(runCheck(["--nope"]).code, 2);
  });
});
