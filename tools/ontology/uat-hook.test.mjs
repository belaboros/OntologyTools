// Tests of the ontology-uat pre-commit hook (spec 0015: AC-4 selection through the CLI, AC-5, AC-6, AC-18 hook
// part). Most cases run the hook in a temporary git repository holding the mini fixture as
// data/ontology-mini-v1.0/; AC-5 runs the config's own entry on the committed v4.0 with a minimal environment.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const HOOK = path.join(HERE, "uat-hook.mjs");
const MINI = path.join(HERE, "fixtures/ontology-dirs/ontology-mini-v1.0");
const DIR = "data/ontology-mini-v1.0";
const DISJOINT = "[] a owl:AllDisjointClasses ; owl:members ( :Dog :Cat ) .";
const ENV = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };

const temps = [];
after(() => temps.forEach((t) => fs.rmSync(t, { recursive: true, force: true })));

/**
 * Runs git in `cwd` with a fixed identity, and fails the test on a git error. ENV leaves out the GIT_* variables that
 * a commit passes to its hooks: with them, git would work on the repository of that commit instead of `cwd`.
 */
function git(cwd, ...args) {
  const r = spawnSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.invalid", ...args], { cwd, encoding: "utf8", env: ENV });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

/** A temporary git repo with the mini fixture committed as data/ontology-mini-v1.0/ (plumbing only, no hooks run). */
function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uat-hook-"));
  temps.push(root);
  fs.cpSync(MINI, path.join(root, DIR), { recursive: true });
  fs.writeFileSync(path.join(root, "README.md"), "# test repo\n");
  git(root, "init", "-q");
  git(root, "add", "-A");
  const tree = git(root, "write-tree").trim();
  const commit = git(root, "commit-tree", tree, "-m", "base").trim();
  git(root, "update-ref", "HEAD", commit);
  return root;
}

/** Runs the hook in `cwd` with `files` as pre-commit would pass them. */
function hook(cwd, files = []) {
  const r = spawnSync(process.execPath, [HOOK, ...files], { cwd, encoding: "utf8", env: ENV });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

/** Rewrites a file of the temporary repo and stages it. */
function edit(root, rel, change) {
  const file = path.join(root, rel);
  fs.writeFileSync(file, change(fs.readFileSync(file, "utf8")));
  git(root, "add", rel);
  return rel;
}

describe("ontology-uat hook", () => {
  it("selects nothing and exits 0 when no ONTOLOGY_DIRECTORY file is staged", () => {
    const root = repo();
    const staged = edit(root, "README.md", (t) => `${t}more\n`);
    assert.deepEqual(hook(root, [staged]), { code: 0, out: "" });
    assert.deepEqual(hook(root, []), { code: 0, out: "" });
  });

  it("passes when the staged directory's UATs pass", () => {
    const root = repo();
    const staged = edit(root, `${DIR}/UAT/uat-mini.yaml`, (t) => `${t}# a comment\n`);
    const { code, out } = hook(root, [staged]);
    assert.equal(code, 0, out);
  });

  it("names the directory, UAT file, failing item, 'breaking change', 'v2.0' and data/README.md (AC-6)", () => {
    const root = repo();
    const staged = edit(root, `${DIR}/ontology.owl.ttl`, (t) => t.replace(DISJOINT, ""));
    const { code, out } = hook(root, [staged]);
    assert.equal(code, 1, out);
    assert.match(out, /data\/ontology-mini-v1\.0: UAT\/uat-mini\.yaml failed: S1-dog-is-cat/);
    assert.match(out, /breaking change/);
    assert.match(out, /data\/ontology-mini-v2\.0\//);
    assert.match(out, /data\/README\.md/);
  });

  it("checks a directory whose only staged change is a deletion (pre-commit passes no file then)", () => {
    const root = repo();
    git(root, "rm", "-q", `${DIR}/UAT/uat-mini.yaml`);
    const { code, out } = hook(root, []);
    assert.equal(code, 1, out);
    assert.match(out, /data\/ontology-mini-v1\.0: no UAT file in UAT\//);
  });

  it("does not check a directory deleted entirely", () => {
    const root = repo();
    git(root, "rm", "-rq", DIR);
    assert.deepEqual(hook(root, []), { code: 0, out: "" });
  });

  it("reports an invalid directory with its problem and data/README.md", () => {
    const root = repo();
    const staged = edit(root, `${DIR}/ontology.owl.ttl`, (t) => `${t}:Broken a\n`);
    const { code, out } = hook(root, [staged]);
    assert.equal(code, 1, out);
    assert.match(out, /data\/ontology-mini-v1\.0: ontology\.owl\.ttl does not parse/);
    assert.match(out, /data\/README\.md/);
  });

  it("runs no file under reasoner/ (AC-18): broken reasoner files do not fail it", () => {
    const root = repo();
    const staged = [
      edit(root, `${DIR}/reasoner/mutations.yaml`, () => "- id: [unclosed\n"),
      edit(root, `${DIR}/reasoner/inferences.yaml`, (t) => t.replaceAll('"True"', '"False"')),
    ];
    const { code, out } = hook(root, staged);
    assert.equal(code, 0, out);
  });
});

/** Sets one environment variable of this process, or removes it when `value` is undefined. */
function setVariable(name, value) {
  if (value === undefined) Reflect.deleteProperty(process.env, name);
  else Reflect.set(process.env, name, value);
}

describe("the temporary repositories of these tests", () => {
  it("do not touch the repository whose commit runs the tests, also from a git worktree", () => {
    // A commit in a worktree passes GIT_DIR and GIT_INDEX_FILE to its hooks. `outer` stands in for the real repository.
    const outer = repo();
    git(outer, "worktree", "add", "-q", "-b", "wt", path.join(outer, "wt"));
    const gitDir = path.join(outer, ".git/worktrees/wt");
    const index = path.join(gitDir, "index");
    const state = () => ({
      refs: git(outer, "for-each-ref"),
      config: fs.readFileSync(path.join(outer, ".git/config"), "utf8"),
      index: fs.readFileSync(index, "base64"),
    });
    const before = state();
    const { GIT_DIR, GIT_INDEX_FILE } = process.env;
    let inner;
    try {
      setVariable("GIT_DIR", gitDir);
      setVariable("GIT_INDEX_FILE", index);
      inner = repo();
    } finally {
      setVariable("GIT_DIR", GIT_DIR);
      setVariable("GIT_INDEX_FILE", GIT_INDEX_FILE);
    }
    assert.deepEqual(state(), before);
    assert.ok(fs.existsSync(path.join(inner, ".git/HEAD")), "the temporary repository has its own .git");
  });
});

describe("the ontology-uat entry of .pre-commit-config.yaml (AC-5)", () => {
  const config = parse(fs.readFileSync(path.join(ROOT, ".pre-commit-config.yaml"), "utf8"));
  const entry = config.repos.flatMap((r) => r.hooks).find((h) => h.id === "ontology-uat");

  it("is a local hook that sees every staged file, also on a commit that only deletes", () => {
    assert.ok(entry, "ontology-uat hook");
    assert.equal(entry.always_run, true);
    assert.equal(entry.require_serial, true);
    assert.ok(new RegExp(entry.files).test("data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl"));
    const ids = config.repos.flatMap((r) => r.hooks).map((h) => h.id);
    assert.ok(ids.indexOf("js-ts-tools") < ids.indexOf("ontology-uat"), "after js-ts-tools (needs node_modules)");
  });

  it("passes on v4.0 with only PATH and HOME set", () => {
    const v4 = "data/ontology-acme-analytical-platform-v4.0";
    const files = fs.readdirSync(path.join(ROOT, v4), { recursive: true }).map((f) => `${v4}/${f}`).filter((f) => fs.statSync(path.join(ROOT, f)).isFile());
    const [cmd, ...args] = entry.entry.split(" ");
    const r = spawnSync(cmd, [...args, ...files], { cwd: ROOT, encoding: "utf8", env: ENV });
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
    assert.equal(ENV.ANTHROPIC_API_KEY, undefined);
  });
});
