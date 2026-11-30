// Tests of the spec 0005 check (AC-9, ADR-0020). The ontology files are git-ignored (idea Q13), so the
// suite skips when v4 is absent (CI, fresh clones) instead of failing.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import N3 from "n3";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SCRIPT = path.join(ROOT, "tools/ontology/check-promotion-steps.mjs");
const V4 = path.join(ROOT, "data/ontology-acme-analytical-platform/acme-analytical-platform-v4.owl.ttl");
const ACME = "http://analytical.platform.acme.org#";
const { namedNode, literal, quad } = N3.DataFactory;
const XSD_INTEGER = namedNode("http://www.w3.org/2001/XMLSchema#integer");

const skip = fs.existsSync(V4) ? false : `${path.relative(ROOT, V4)} is absent (git-ignored data, ADR-0020)`;

/** Runs the check CLI and returns its exit code and combined output. */
function runCheck(args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8" });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

describe("check-promotion-steps (spec 0005, AC-9)", { skip }, () => {
  let dir;
  let quads;

  /** Writes v4 with `change` applied to a copy of its quads, and returns the file path. */
  function alteredCopy(name, change) {
    const store = new N3.Store(quads);
    change(store);
    const writer = new N3.Writer({ prefixes: { "": ACME } });
    writer.addQuads(store.getQuads(null, null, null, null));
    const file = path.join(dir, `${name}.ttl`);
    writer.end((err, text) => {
      if (err) throw err;
      fs.writeFileSync(file, text);
    });
    return file;
  }

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "promotion-steps-"));
    quads = new N3.Parser().parse(fs.readFileSync(V4, "utf8"));
  });

  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("passes on v4", () => {
    const { code, out } = runCheck([]);
    assert.equal(code, 0, out);
    for (let n = 1; n <= 8; n++) assert.match(out, new RegExp(`PASS AC-${n}\\b`));
  });

  it("fails AC-5 without a requiresApproval", () => {
    const file = alteredCopy("no-approval", (s) =>
      s.removeQuad(quad(namedNode(`${ACME}DEV_to_ACC`), namedNode(`${ACME}requiresApproval`), namedNode(`${ACME}Approval2`))),
    );
    const { code, out } = runCheck(["--v4", file]);
    assert.notEqual(code, 0, out);
    assert.match(out, /FAIL AC-5/);
  });

  it("fails AC-7 with an extra nextStep", () => {
    const file = alteredCopy("extra-next", (s) =>
      s.addQuad(quad(namedNode(`${ACME}ACC_to_PRD`), namedNode(`${ACME}nextStep`), namedNode(`${ACME}LAB_to_DEV`))),
    );
    const { code, out } = runCheck(["--v4", file]);
    assert.notEqual(code, 0, out);
    assert.match(out, /FAIL AC-7/);
  });

  it("fails AC-8 with a changed level", () => {
    const approval = namedNode(`${ACME}Approval1`);
    const level = namedNode(`${ACME}level`);
    const file = alteredCopy("changed-level", (s) => {
      s.removeQuads(s.getQuads(approval, level, null, null));
      s.addQuad(quad(approval, level, literal("3", XSD_INTEGER)));
    });
    const { code, out } = runCheck(["--v4", file]);
    assert.notEqual(code, 0, out);
    assert.match(out, /FAIL AC-8/);
  });
});

// Needs no ontology file, so it runs everywhere, CI included.
describe("check-promotion-steps without its input (spec 0005, AC-1 error path)", () => {
  it("fails and names the file when v4 is missing", () => {
    const missing = path.join(os.tmpdir(), `promotion-steps-missing-${process.pid}.ttl`);
    const { code, out } = runCheck(["--v4", missing]);
    assert.notEqual(code, 0, out);
    assert.match(out, /FAIL AC-1/);
    assert.ok(out.includes(missing), out);
  });
});
