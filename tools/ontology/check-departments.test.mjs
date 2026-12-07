// Tests of the spec 0010 check (AC-10, ADR-1020). The ACME ontology v4.0 is committed (ADR-1022, ADR-1024), so a missing file
// is a failure here, not a reason to skip.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SCRIPT = path.join(ROOT, "tools/ontology/check-departments.mjs");
const V3 = path.join(ROOT, "data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl");

/** Runs the check CLI and returns its exit code and combined output. */
function runCheck(args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8" });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

describe("check-departments (spec 0010, AC-10)", () => {
  let dir;
  let text;

  /** Writes v3 with `from` replaced by `to` (which must occur exactly once), and returns the file path. */
  function alteredCopy(name, from, to) {
    assert.equal(text.split(from).length, 2, `${name}: the text to replace must occur exactly once in v3`);
    const file = path.join(dir, `${name}.ttl`);
    fs.writeFileSync(file, text.replace(from, to));
    return file;
  }

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "departments-"));
    text = fs.readFileSync(V3, "utf8");
  });

  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("passes on v4.0 with no arguments", () => {
    const { code, out } = runCheck([]);
    assert.equal(code, 0, out);
    for (let n = 1; n <= 9; n++) assert.match(out, new RegExp(`PASS AC-${n}\\b`));
  });

  it("fails AC-2 without the team AllDisjointClasses", () => {
    const file = alteredCopy("no-team-disjoint", "[] a owl:AllDisjointClasses ;\n    owl:members ( :ProductTeam :PlatformTeam ) .", "");
    const { code, out } = runCheck(["--v3", file]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-2 .*AllDisjointClasses/);
  });

  it("fails AC-4 with rdfs:domain :ProductTeam on :belongsToDepartment", () => {
    const file = alteredCopy("product-team-domain", "rdfs:domain :Team ; rdfs:range :Department ;", "rdfs:domain :Team , :ProductTeam ; rdfs:range :Department ;");
    const { code, out } = runCheck(["--v3", file]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-4 .*:belongsToDepartment rdfs:domain/);
  });

  it("fails AC-7 when the CollectiveLabBudget cardinality is onClass :Department", () => {
    const from = '[ a owl:Restriction ; owl:onProperty :budgetOf ;\n          owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductDepartment ;';
    const file = alteredCopy("budget-on-department", from, from.replace(":ProductDepartment", ":Department"));
    const { code, out } = runCheck(["--v3", file]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-7 .*:budgetOf ; owl:qualifiedCardinality/);
  });

  it("fails and names the file when v3 is missing", () => {
    const missing = path.join(dir, "missing.ttl");
    const { code, out } = runCheck(["--v3", missing]);
    assert.equal(code, 1, out);
    assert.match(out, /FAIL AC-1 .*missing\.ttl: cannot read/);
    assert.match(out, /FAIL AC-9 +not run: .*missing\.ttl did not load/);
  });

  it("--ontology and --v3 give the same result", () => {
    const file = path.join(dir, "flag.ttl");
    fs.writeFileSync(file, `${text}\n:Broken a\n`);
    const viaOntology = runCheck(["--ontology", file]);
    assert.equal(viaOntology.code, 1, viaOntology.out);
    assert.match(viaOntology.out, /\(ontology: .*flag\.ttl\)/);
    assert.deepEqual(runCheck(["--v3", file]), viaOntology);
    assert.equal(runCheck(["--ontology", V3]).code, 0);
  });

  it("exits 2 when both --ontology and --v3 are given", () => {
    assert.equal(runCheck(["--ontology", V3, "--v3", V3]).code, 2);
  });

  it("exits 2 on a bad command line", () => {
    assert.equal(runCheck(["--nope"]).code, 2);
  });
});
