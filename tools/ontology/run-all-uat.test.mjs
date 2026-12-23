// Tests of 20_run_all_UAT.sh (spec 0015: AC-7, AC-8, AC-9, AC-18 script part). AC-7 runs the script on the
// real repo, offline. The other cases build a temporary root: a copy of the script, a data/ folder with copies
// of the mini fixture, and symlinks to apps/, tools/ and node_modules/. Every live-mode case sets
// ANTHROPIC_API_KEY="", which with-env.sh never overwrites, so no call to Claude is possible.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const SCRIPT = "scripts/20_run_all_UAT.sh";
const MINI = path.join(HERE, "fixtures/ontology-dirs/ontology-mini-v1.0");
const V4 = "data/ontology-acme-analytical-platform-v4.0";

const temps = [];
after(() => temps.forEach((t) => fs.rmSync(t, { recursive: true, force: true })));

/** A temporary root with the script, data/<name> copies of the mini fixture, and symlinks to the real tooling. */
function tempRoot(names) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "run-all-uat-"));
  temps.push(root);
  fs.mkdirSync(path.join(root, "scripts"));
  fs.copyFileSync(path.join(ROOT, SCRIPT), path.join(root, SCRIPT));
  fs.chmodSync(path.join(root, SCRIPT), 0o755);
  for (const link of ["apps", "tools", "node_modules"]) fs.symlinkSync(path.join(ROOT, link), path.join(root, link));
  fs.mkdirSync(path.join(root, "data"));
  for (const name of names) fs.cpSync(MINI, path.join(root, "data", name), { recursive: true });
  return root;
}

/** Runs the script in `root` with `args` and `input` on stdin; the environment has no ANTHROPIC_API_KEY value. */
function run(root, args, input = "") {
  const env = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ANTHROPIC_API_KEY: "" };
  const r = spawnSync("bash", [path.join(root, SCRIPT), ...args], { cwd: root, encoding: "utf8", env, input });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

/** The UAT files the script ran, from its "=== <file>" lines. */
const ran = (out) => [...out.matchAll(/^=== (\S+\.ya?ml)$/gm)].map((m) => m[1]);

describe("20_run_all_UAT.sh on the repo (AC-7)", () => {
  it("--offline runs every UAT of every directory and exits 0", () => {
    const { code, out } = run(ROOT, ["--offline"]);
    assert.equal(code, 0, out);
    assert.ok(ran(out).length >= 3, out);
    assert.ok(ran(out).every((f) => /^data\/ontology-[a-z0-9-]+-v\d+\.\d+\/UAT\//.test(f)), out);
    assert.match(out, /^PASSED +data\/ontology-acme-analytical-platform-v4\.0\/UAT\/uat-0010-departments-and-lab-budget\.yaml +\d+ passed, 0 failed, \d+ questions$/m);
  });

  it("--offline <v4.0> runs only that directory", () => {
    const { code, out } = run(ROOT, ["--offline", `${V4}/`]);
    assert.equal(code, 0, out);
    assert.deepEqual(ran(out), [
      `${V4}/UAT/uat-0010-departments-and-lab-budget.yaml`,
      `${V4}/UAT/uat-0011-workload-budget.yaml`,
      `${V4}/UAT/uat-0013-personal-engineer-budget.yaml`,
      `${V4}/UAT/uat-0017-uses-platform-service.yaml`,
    ]);
  });

  it("--help lists --offline, --pick and directories", () => {
    const { code, out } = run(ROOT, ["--help"]);
    assert.equal(code, 0, out);
    for (const word of ["--offline", "--pick", "ONTOLOGY_DIRECTORY"]) assert.ok(out.includes(word), word);
  });

  it("exits 64 on an unknown option", () => {
    assert.equal(run(ROOT, ["--nope"]).code, 64);
  });
});

describe("20_run_all_UAT.sh --pick (AC-8)", () => {
  const V1 = "data/ontology-mini-v1.0/UAT/uat-mini.yaml";
  const V2 = "data/ontology-mini-v2.0/UAT/uat-mini.yaml";

  it("lists the directories and 'all', and runs the picked ones", () => {
    const root = tempRoot(["ontology-mini-v1.0", "ontology-mini-v2.0", "ontology-example"]);
    const one = run(root, ["--pick", "--offline"], "1\n");
    assert.equal(one.code, 0, one.out);
    assert.match(one.out, /^ *1\) data\/ontology-mini-v1\.0$/m);
    assert.match(one.out, /^ *2\) data\/ontology-mini-v2\.0$/m);
    assert.match(one.out, /^ *3\) all$/m);
    assert.deepEqual(ran(one.out), [V1]);
    assert.deepEqual(ran(run(root, ["--offline", "--pick"], "3\n").out), [V1, V2]);
    assert.deepEqual(ran(run(root, ["--pick", "--offline"], "2 1 2\n").out), [V2, V1]);
  });

  for (const [label, input] of [["x", "x\n"], ["0", "0\n"], ["4 (out of range)", "4\n"], ["an empty line", "\n"], ["no input (EOF)", ""], ["*", "*\n"]]) {
    it(`exits 64 and runs nothing on ${label}`, () => {
      const root = tempRoot(["ontology-mini-v1.0", "ontology-mini-v2.0"]);
      const { code, out } = run(root, ["--pick", "--offline"], input);
      assert.equal(code, 64, out);
      assert.doesNotMatch(out, /^===/m);
    });
  }

  it("exits 64 when --pick is given with a directory", () => {
    const root = tempRoot(["ontology-mini-v1.0"]);
    const { code, out } = run(root, ["--pick", "data/ontology-mini-v1.0"], "1\n");
    assert.equal(code, 64, out);
    assert.doesNotMatch(out, /^===/m);
  });
});

describe("20_run_all_UAT.sh directory errors and modes (AC-9, AC-18)", () => {
  it("shows ERROR for a missing, a non-ONTOLOGY_DIRECTORY and an invalid directory, and exits 1", () => {
    const root = tempRoot(["ontology-mini-v1.0", "ontology-mini-v3.0"]);
    fs.rmSync(path.join(root, "data/ontology-mini-v3.0/UAT"), { recursive: true });
    const args = ["--offline", "data/ontology-mini-v9.0", "tools/ontology/fixtures", "data/ontology-mini-v3.0", "data/ontology-mini-v1.0"];
    const { code, out } = run(root, args);
    assert.equal(code, 1, out);
    assert.match(out, /^ERROR +data\/ontology-mini-v9\.0 +\(not an ONTOLOGY_DIRECTORY/m);
    assert.match(out, /^ERROR +tools\/ontology\/fixtures +\(not an ONTOLOGY_DIRECTORY/m);
    assert.match(out, /^ERROR +data\/ontology-mini-v3\.0 +\(no UAT file in UAT\//m);
    assert.match(out, /^PASSED +data\/ontology-mini-v1\.0\/UAT\/uat-mini\.yaml +1 passed, 0 failed, 1 questions$/m);
    assert.match(out, /3 of 4 UAT set\(s\) did not pass/);
  });

  it("FAILED and exit 1 when a UAT item fails", () => {
    const root = tempRoot(["ontology-mini-v1.0"]);
    const file = path.join(root, "data/ontology-mini-v1.0/ontology.owl.ttl");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("[] a owl:AllDisjointClasses ; owl:members ( :Dog :Cat ) .", ""));
    const { code, out } = run(root, ["--offline"]);
    assert.equal(code, 1, out);
    assert.match(out, /^FAILED +data\/ontology-mini-v1\.0\/UAT\/uat-mini\.yaml +0 passed, 1 failed, 1 questions$/m);
  });

  it("runs no file under reasoner/: broken reasoner files do not fail it", () => {
    const root = tempRoot(["ontology-mini-v1.0"]);
    fs.writeFileSync(path.join(root, "data/ontology-mini-v1.0/reasoner/mutations.yaml"), "- id: [unclosed\n");
    fs.writeFileSync(path.join(root, "data/ontology-mini-v1.0/reasoner/inferences.yaml"), "not: [a golden file\n");
    const { code, out } = run(root, ["--offline"]);
    assert.equal(code, 0, out);
    assert.deepEqual(ran(out), ["data/ontology-mini-v1.0/UAT/uat-mini.yaml"]);
  });

  it("live mode without a key exits 2", () => {
    const root = tempRoot(["ontology-mini-v1.0"]);
    const { code, out } = run(root, ["data/ontology-mini-v1.0"]);
    assert.equal(code, 2, out);
    assert.match(out, /ANTHROPIC_API_KEY/);
  });
});
