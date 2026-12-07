// Checks of the repo layout after spec 0015 (AC-3, AC-10, AC-11, AC-12, AC-14, AC-15): the ACME ontology lives only in its
// ONTOLOGY_DIRECTORY v4.0, no UAT file names its ontology on a header line, and the retired checks are gone.
// This file pins v4.0: when the ACME ontology moves to a new MAJOR version, update it in the same commit.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { listOntologyDirs, uatFiles } from "./ontology-dirs.mjs";
import { ROOT } from "./uat-offline.mjs";

const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const V4 = "data/ontology-acme-analytical-platform-v4.0";

describe("layout of spec 0015", () => {
  it("no UAT file under data/*/UAT/ has a '# ontology:' line (AC-3)", () => {
    const data = path.join(ROOT, "data");
    const uatDirs = fs.readdirSync(data, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(data, e.name));
    const withHeader = uatDirs.flatMap(uatFiles).filter((f) => /^# ontology:/m.test(fs.readFileSync(f, "utf8")));
    assert.deepEqual(withHeader.map((f) => path.relative(ROOT, f)), []);
    assert.ok(listOntologyDirs(ROOT).includes(V4));
  });

  it("the old ACME folder is gone; v4.0 has ontology.owl.ttl, L1–L4.json and the three UAT files (AC-11)", () => {
    assert.ok(!exists("data/ontology-acme-analytical-platform"), "the old flat folder is deleted");
    for (const file of ["ontology.owl.ttl", ...[1, 2, 3, 4].map((n) => `ontology.owl.ttl.L${n}.json`)]) assert.ok(exists(`${V4}/${file}`), file);
    for (const uat of ["uat-0010-departments-and-lab-budget.yaml", "uat-0011-workload-budget.yaml", "uat-0013-personal-engineer-budget.yaml"]) {
      assert.ok(exists(`${V4}/UAT/${uat}`), uat);
    }
    assert.ok(exists(`${V4}/UAT/README.md`), "the UAT README moved in");
    for (const file of ["inferences-0011.yaml", "inferences-0013.yaml", "mutations.yaml"]) assert.ok(exists(`${V4}/reasoner/${file}`), file);
  });

  it("uat-0010/0011/0013.test.mjs are gone (AC-10)", () => {
    for (const n of ["0010", "0011", "0013"]) assert.ok(!exists(`tools/ontology/uat-${n}.test.mjs`), n);
  });

  it("retired checks are gone (AC-14)", () => {
    for (const file of ["check-promotion-steps.mjs", "check-promotion-steps.test.mjs", "acme-v5.test.mjs"]) assert.ok(!exists(`tools/ontology/${file}`), file);
    assert.equal(JSON.parse(read("package.json")).scripts["check:promotion-steps"], undefined);
  });

  it("data/README.md describes ONTOLOGY_DIRECTORIES (AC-12)", () => {
    const readme = read("data/README.md");
    const section = readme.slice(readme.indexOf("## Ontology directories"));
    assert.ok(readme.includes("## Ontology directories"), "section heading");
    const words = ["ontology-<slug>-v<MAJOR>.<MINOR>", "ontology.owl.ttl", "UAT/", "reasoner/", "ontology-uat", "20_run_all_UAT.sh", "--offline", "--pick", "v<MAJOR+1>.0", "git mv"];
    for (const word of words) assert.ok(section.includes(word), word);
  });

  it("git grep finds the old folder path only in history-only places (AC-15)", () => {
    const needle = ["data/ontology-acme-analytical-platform", "/"].join("");
    const excluded = [":(exclude)docs/sessions", ":(exclude)docs/ideas", ":(exclude)docs/specs", ":(exclude,glob)apps/*/docs/specs/**", ":(exclude)docs/architecture/adr"];
    const r = spawnSync("git", ["grep", "-l", "-F", needle, "--", ".", ...excluded], { cwd: ROOT, encoding: "utf8" });
    assert.equal(r.status, 1, `files still naming the old folder:\n${r.stdout}${r.stderr}`);
  });

  it("specs 0005 and 0006 note the retirement by spec 0015 (AC-14)", () => {
    const specs = ["docs/specs/0005-environment-promotion-steps/spec.md", "apps/ontology-diagram-editor/docs/specs/0006-draw-containers-from-annotation/spec.md"];
    for (const spec of specs) assert.match(read(spec), /Retired check \(2026-12-05\):.*spec 0015/, spec);
  });
});
