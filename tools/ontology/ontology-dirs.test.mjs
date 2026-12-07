// Tests of the ONTOLOGY_DIRECTORY layout module (spec 0015: AC-1, AC-2, AC-4 selection, AC-10 empty root).
// Each test builds a temporary root with a data/ folder, from the mini fixture.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  isOntologyDirName,
  listOntologyDirs,
  reasonerFiles,
  requireOntologyDirs,
  selectStagedDirs,
  uatFiles,
  validateOntologyDir,
} from "./ontology-dirs.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MINI = path.join(HERE, "fixtures/ontology-dirs/ontology-mini-v1.0");
const CLI = path.join(HERE, "ontology-dirs.mjs");

/** Makes a temporary root whose data/ holds a copy of the mini fixture under each name in `names`. */
function makeRoot(names = []) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ontology-dirs-"));
  fs.mkdirSync(path.join(root, "data"));
  for (const name of names) fs.cpSync(MINI, path.join(root, "data", name), { recursive: true });
  return root;
}

const roots = [];
function root(names) {
  const r = makeRoot(names);
  roots.push(r);
  return r;
}
after(() => roots.forEach((r) => fs.rmSync(r, { recursive: true, force: true })));

describe("isOntologyDirName (AC-1)", () => {
  it("matches ontology-a-v1.0 and ontology-a-b-v12.3, not ontology-a-v1, ontology-a-1.0, Ontology-a-v1.0", () => {
    for (const name of ["ontology-a-v1.0", "ontology-a-b-v12.3", "ontology-acme-analytical-platform-v4.0"]) assert.ok(isOntologyDirName(name), name);
    for (const name of ["ontology-a-v1", "ontology-a-1.0", "Ontology-a-v1.0", "ontology-example", "ontology-foo", "ontology--v1.0", "ontology-a-v1.0.1"]) {
      assert.ok(!isOntologyDirName(name), name);
    }
  });
});

describe("listOntologyDirs (AC-1, AC-10)", () => {
  it("lists only …-v4.0 next to ontology-example and ontology-foo", () => {
    const r = root(["ontology-acme-analytical-platform-v4.0", "ontology-example", "ontology-foo"]);
    assert.deepEqual(listOntologyDirs(r), ["data/ontology-acme-analytical-platform-v4.0"]);
  });

  it("sorts by slug, then MAJOR and MINOR as numbers", () => {
    const r = root(["ontology-b-v1.0", "ontology-a-v10.0", "ontology-a-v9.2", "ontology-a-v9.10"]);
    assert.deepEqual(listOntologyDirs(r), ["data/ontology-a-v9.2", "data/ontology-a-v9.10", "data/ontology-a-v10.0", "data/ontology-b-v1.0"]);
  });

  it("ignores files whose names match the pattern", () => {
    const r = root([]);
    fs.writeFileSync(path.join(r, "data", "ontology-a-v1.0"), "");
    assert.deepEqual(listOntologyDirs(r), []);
  });

  it("an empty data root lists no directory, and requireOntologyDirs throws 'no ONTOLOGY_DIRECTORY'", () => {
    const r = root([]);
    assert.deepEqual(listOntologyDirs(r), []);
    assert.throws(() => requireOntologyDirs(r), /no ONTOLOGY_DIRECTORY under data\//);
  });

  it("a root without data/ lists no directory", () => {
    const r = fs.mkdtempSync(path.join(os.tmpdir(), "ontology-dirs-"));
    roots.push(r);
    assert.deepEqual(listOntologyDirs(r), []);
  });
});

describe("validateOntologyDir (AC-2)", () => {
  const dir = "data/ontology-mini-v1.0";

  it("is valid without L*.json", () => {
    const r = root(["ontology-mini-v1.0"]);
    assert.deepEqual(validateOntologyDir(r, dir), []);
    assert.deepEqual(validateOntologyDir(r, `${dir}/`), [], "a trailing slash is fine");
  });

  it("reports missing ontology.owl.ttl", () => {
    const r = root(["ontology-mini-v1.0"]);
    fs.rmSync(path.join(r, dir, "ontology.owl.ttl"));
    assert.deepEqual(validateOntologyDir(r, dir), ["missing ontology.owl.ttl"]);
  });

  it("reports an unparsable ontology.owl.ttl with its line", () => {
    const r = root(["ontology-mini-v1.0"]);
    fs.appendFileSync(path.join(r, dir, "ontology.owl.ttl"), ":Broken a\n");
    const problems = validateOntologyDir(r, dir);
    assert.equal(problems.length, 1, problems.join("\n"));
    assert.match(problems[0], /^ontology\.owl\.ttl does not parse: .*line \d+/);
  });

  it("reports no UAT file", () => {
    const r = root(["ontology-mini-v1.0"]);
    fs.rmSync(path.join(r, dir, "UAT/uat-mini.yaml"));
    fs.writeFileSync(path.join(r, dir, "UAT/README.md"), "# not a UAT\n");
    assert.deepEqual(validateOntologyDir(r, dir), ["no UAT file in UAT/ (*.yaml, *.yml)"]);
  });

  it("reports a path that is not an ONTOLOGY_DIRECTORY, or does not exist", () => {
    const r = root(["ontology-mini-v1.0", "ontology-example"]);
    assert.match(validateOntologyDir(r, "data/ontology-example")[0], /^not an ONTOLOGY_DIRECTORY \(/);
    assert.match(validateOntologyDir(r, "tools/ontology-a-v1.0")[0], /^not an ONTOLOGY_DIRECTORY \(/);
    assert.match(validateOntologyDir(r, "data/ontology-mini-v9.0")[0], /^not an ONTOLOGY_DIRECTORY \(.*does not exist/);
  });
});

describe("uatFiles and reasonerFiles", () => {
  it("lists *.yaml and *.yml in UAT/, sorted, and splits reasoner/ into golden files and mutations", () => {
    const r = root(["ontology-mini-v1.0"]);
    const dir = path.join(r, "data/ontology-mini-v1.0");
    fs.writeFileSync(path.join(dir, "UAT/a.yml"), "[]\n");
    assert.deepEqual(uatFiles(dir), [path.join(dir, "UAT/a.yml"), path.join(dir, "UAT/uat-mini.yaml")]);
    assert.deepEqual(reasonerFiles(dir), { golden: [path.join(dir, "reasoner/inferences.yaml")], mutations: path.join(dir, "reasoner/mutations.yaml") });
    fs.rmSync(path.join(dir, "reasoner"), { recursive: true });
    assert.deepEqual(reasonerFiles(dir), { golden: [], mutations: null });
  });
});

describe("selectStagedDirs (AC-4)", () => {
  let r;
  const V4 = "data/ontology-acme-analytical-platform-v4.0";
  const V41 = "data/ontology-acme-analytical-platform-v4.1";

  before(() => {
    r = root(["ontology-acme-analytical-platform-v4.0", "ontology-example"]);
  });

  const select = (staged, deleted = []) => selectStagedDirs({ root: r, staged, deleted });

  it("a changed file in v4.0 selects v4.0", () => assert.deepEqual(select([`${V4}/ontology.owl.ttl`, `${V4}/UAT/uat-mini.yaml`]), [V4]));
  it("only README.md selects nothing", () => assert.deepEqual(select(["README.md"]), []));
  it("data/ontology-example/x selects nothing", () => assert.deepEqual(select(["data/ontology-example/x"]), []));
  it("a file directly under data/ selects nothing", () => assert.deepEqual(select(["data/README.md"]), []));

  it("a rename v4.0 → v4.1 selects v4.1 only", () => {
    fs.renameSync(path.join(r, V4), path.join(r, V41));
    try {
      assert.deepEqual(select([`${V41}/ontology.owl.ttl`], [`${V4}/ontology.owl.ttl`]), [V41]);
    } finally {
      fs.renameSync(path.join(r, V41), path.join(r, V4));
    }
  });

  it("one UAT deleted from a directory that still exists selects that directory", () => {
    assert.deepEqual(select([], [`${V4}/UAT/old.yaml`]), [V4]);
  });

  it("a whole directory deleted selects nothing", () => {
    assert.deepEqual(select([], ["data/ontology-gone-v1.0/ontology.owl.ttl", "data/ontology-gone-v1.0/UAT/a.yaml"]), []);
  });
});

describe("command line", () => {
  const run = (cwd, args) => {
    const res = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8" });
    return { code: res.status, out: res.stdout, err: res.stderr };
  };

  it("list prints one directory per line and exits 0, even with none", () => {
    const r = root(["ontology-mini-v1.0", "ontology-mini-v2.0", "ontology-example"]);
    assert.deepEqual(run(r, ["list"]), { code: 0, out: "data/ontology-mini-v1.0\ndata/ontology-mini-v2.0\n", err: "" });
    assert.deepEqual(run(root([]), ["list"]), { code: 0, out: "", err: "" });
  });

  it("validate prints <dir>: <problem> lines and exits 1 if any directory is invalid", () => {
    const r = root(["ontology-mini-v1.0", "ontology-mini-v2.0"]);
    fs.rmSync(path.join(r, "data/ontology-mini-v2.0/ontology.owl.ttl"));
    assert.equal(run(r, ["validate", "data/ontology-mini-v1.0/"]).code, 0);
    const bad = run(r, ["validate", "data/ontology-mini-v1.0", "data/ontology-mini-v2.0"]);
    assert.equal(bad.code, 1);
    assert.equal(bad.out, "data/ontology-mini-v2.0: missing ontology.owl.ttl\n");
  });

  it("exits 64 on a bad command", () => {
    assert.equal(run(root([]), ["nope"]).code, 64);
    assert.equal(run(root([]), ["validate"]).code, 64);
  });
});
