// Tests of the quality gate's wiring (spec 0012; template ADR-0019): CI runs .pre-commit-config.yaml
// in the "Pre-commit hooks (all files)" job, with Node set up, and that config holds every js-ts check.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const yaml = (rel) => parse(read(rel));

const JS_TOOLS = ["eslint", "depcruise", "tsc", "vitest"];

/** The steps of the CI job that runs every pre-commit hook. */
function preCommitJob() {
  const job = yaml(".github/workflows/security.yml").jobs["pre-commit"];
  assert.equal(job.name, "Pre-commit hooks (all files)");
  return job;
}

/** Every local hook of .pre-commit-config.yaml, in order. */
function localHooks() {
  return yaml(".pre-commit-config.yaml").repos.filter((r) => r.repo === "local").flatMap((r) => r.hooks);
}
const jsHooks = () => localHooks().filter((h) => h.id.startsWith("js-ts-"));

describe("CI runs the one gate (spec 0012)", () => {
  it("AC-1: CI pre-commit job sets up Node and skips only gitleaks", () => {
    const steps = preCommitJob().steps;
    const run = steps.find((s) => s.name === "Run hooks");
    const node = steps.find((s) => /^actions\/setup-node@[0-9a-f]{40}$/.test(s.uses ?? ""));
    const install = steps.find((s) => s.run === "npm ci --ignore-scripts");
    assert.ok(node && install && run, "pinned setup-node, npm ci and Run hooks steps");
    assert.equal(node.with?.cache, "npm");
    const order = [node, install, run].map((s) => steps.indexOf(s));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), "Node setup, then npm ci, then Run hooks");
    assert.equal(run.env.SKIP.trim(), "gitleaks-system");
  });

  it("AC-6: CI sets PERF_BUDGET_FACTOR for the speed tests", () => {
    const job = preCommitJob();
    const factor = Number(job.env?.PERF_BUDGET_FACTOR);
    assert.ok(factor > 1, "job env PERF_BUDGET_FACTOR > 1");
  });

  it("AC-2: quality.yml is gone and every js-ts check is a pre-commit hook", () => {
    assert.equal(fs.existsSync(path.join(ROOT, ".github/workflows/quality.yml")), false);
    const entries = jsHooks().map((h) => h.entry);
    for (const want of ["npm run --silent lint:eslint", "npm run --silent lint:deps", "npm run --silent typecheck",
      "npm run --silent test:workspaces", "npm run --silent test:tools", "npm audit --audit-level=high"]) {
      assert.ok(entries.includes(want), `hook with entry '${want}'`);
    }
  });
});

describe("missing tools fail loudly (spec 0012, AC-3)", () => {
  it("js-ts-tools runs first, with the install command and every tool", () => {
    const [guard, ...rest] = jsHooks();
    assert.equal(guard.id, "js-ts-tools");
    assert.equal(guard.language, "script");
    assert.equal(guard.pass_filenames, false);
    const entry = guard.entry;
    assert.match(entry, /^tools\/quality\/require-tools\.sh /);
    assert.match(entry, /--install "npm ci"/);
    assert.match(entry, /--lock package-lock\.json --stamp node_modules\/\.package-lock\.json/);
    for (const t of JS_TOOLS) assert.match(entry, new RegExp(`node_modules/\\.bin/${t}(\\s|$)`));
    const guardFiles = new RegExp(guard.files);
    const samples = ["a.ts", "a.tsx", "a.mjs", "eslint.config.mjs", "docs/architecture/components.json",
      "tsconfig.json", "package.json", "package-lock.json", "data/x/y.ttl", "tools/x/y.mjs"];
    for (const h of rest.filter((h) => h.id !== "js-ts-audit")) {
      for (const s of samples.filter((x) => new RegExp(h.files).test(x))) {
        assert.ok(guardFiles.test(s), `guard covers ${s}, which ${h.id} checks`);
      }
    }
  });

  it("require-tools fails with npm ci when node_modules is missing", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gate-"));
    fs.writeFileSync(path.join(dir, "package-lock.json"), "{}");
    const args = ["--install", "npm ci", "--lock", "package-lock.json", "--stamp", "node_modules/.package-lock.json",
      ...JS_TOOLS.map((t) => `node_modules/.bin/${t}`)];
    const r = spawnSync(path.join(ROOT, "tools/quality/require-tools.sh"), args, { cwd: dir, encoding: "utf8" });
    fs.rmSync(dir, { recursive: true, force: true });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /npm ci/);
  });

  it("require-tools fails with npm ci when package-lock.json is newer than the install", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gate-"));
    const bin = path.join(dir, "node_modules/.bin");
    fs.mkdirSync(bin, { recursive: true });
    for (const t of JS_TOOLS) fs.writeFileSync(path.join(bin, t), "#!/bin/sh\n", { mode: 0o755 });
    const stamp = path.join(dir, "node_modules/.package-lock.json");
    const lock = path.join(dir, "package-lock.json");
    fs.writeFileSync(stamp, "{}");
    fs.writeFileSync(lock, "{}");
    const args = ["--install", "npm ci", "--lock", "package-lock.json", "--stamp", "node_modules/.package-lock.json",
      ...JS_TOOLS.map((t) => `node_modules/.bin/${t}`)];
    const guard = () => spawnSync(path.join(ROOT, "tools/quality/require-tools.sh"), args, { cwd: dir, encoding: "utf8" });
    fs.utimesSync(lock, new Date(1000e3), new Date(1000e3));
    fs.utimesSync(stamp, new Date(2000e3), new Date(2000e3));
    assert.equal(guard().status, 0, "install newer than the lockfile passes");
    fs.utimesSync(lock, new Date(3000e3), new Date(3000e3));
    const r = guard();
    fs.rmSync(dir, { recursive: true, force: true });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /older than package-lock\.json[\s\S]*npm ci/);
  });
});

describe("tools tests always run (spec 0012, AC-5)", () => {
  it("js-ts-test-tools hook runs test:tools on its own", () => {
    const hook = jsHooks().find((h) => h.id === "js-ts-test-tools");
    assert.ok(hook, "js-ts-test-tools hook");
    assert.equal(hook.entry, "npm run --silent test:tools");
    assert.ok(new RegExp(hook.files).test("tools/ontology/check-departments.mjs"));
    assert.ok(new RegExp(hook.files).test("data/ontology-acme-analytical-platform-v4.0/UAT/README.md"));
  });
});

describe("Dependabot (spec 0012, AC-8)", () => {
  it("dependabot ignores typescript majors", () => {
    const npm = yaml(".github/dependabot.yml").updates.find((u) => u["package-ecosystem"] === "npm");
    const rule = (npm.ignore ?? []).find((i) => i["dependency-name"] === "typescript");
    assert.ok(rule, "ignore rule for typescript");
    assert.deepEqual(rule["update-types"], ["version-update:semver-major"]);
  });
});

describe("browser tests in CI (spec 0026, ADR-1026)", () => {
  const workflow = () => yaml(".github/workflows/e2e.yml");
  const appsWithBrowserTests = () => fs.readdirSync(path.join(ROOT, "apps"))
    .filter((app) => fs.existsSync(path.join(ROOT, "apps", app, "package.json")))
    .filter((app) => JSON.parse(read(`apps/${app}/package.json`)).scripts?.e2e);

  it("AC-1: runs for every pull request, without a path filter or secrets", () => {
    const { on } = workflow();
    assert.ok("pull_request" in on);
    assert.equal(on.pull_request, null, "no filter: a required check that never starts blocks the pull request");
    assert.equal("pull_request_target" in on, false);
    assert.doesNotMatch(read(".github/workflows/e2e.yml"), /secrets\./);
  });

  it("AC-2: runs every app with an e2e script on Linux, the editor in both browsers", () => {
    const { browser } = workflow().jobs;
    assert.match(browser["runs-on"], /^ubuntu-/);
    assert.ok(Number(browser.env.PERF_BUDGET_FACTOR) > 1, "speed limits scale on shared machines (ADR-1023)");
    const rows = browser.strategy.matrix.include;
    assert.deepEqual([...new Set(rows.map((r) => r.app))].sort(), appsWithBrowserTests().sort());
    const editor = rows.filter((r) => r.app === "ontology-diagram-editor").map((r) => r.browser);
    assert.deepEqual([...new Set(editor)].sort(), ["chromium", "webkit"]);
    for (const { app, browser: name, script } of rows) {
      const command = JSON.parse(read(`apps/${app}/package.json`)).scripts[script];
      assert.match(command, new RegExp(`--project=${name}$`), `${app}: ${script} runs only ${name}`);
    }
  });

  it("AC-8: no part of WebKit's tests is left out, and nothing waits for Ubuntu's package server", () => {
    const { browser } = workflow().jobs;
    const parts = browser.strategy.matrix.include.filter((r) => r.browser === "webkit").map((r) => r.part);
    assert.deepEqual(parts, parts.map((_, i) => `${i + 1}/${parts.length}`));
    for (const { run = "" } of browser.steps) assert.doesNotMatch(run, /apt-get|--with-deps/);
    const versions = appsWithBrowserTests().map((app) => JSON.parse(read(`apps/${app}/package.json`)).devDependencies["@playwright/test"]);
    for (const v of versions) assert.match(v, /^\d+\.\d+\.\d+$/, "an exact version, which names Playwright's image");
  });

  it("AC-6: every screenshot test runs nightly on a pinned macOS version, not on pull requests", () => {
    const { on, jobs } = yaml(".github/workflows/mac-screenshots.yml");
    assert.deepEqual(Object.keys(on).sort(), ["schedule", "workflow_dispatch"]);
    assert.match(jobs.screenshots["runs-on"], /^macos-\d+(-intel)?$/);
    assert.ok(jobs.screenshots.steps.some((s) => s.run?.endsWith("--project=chromium --grep @mac-screenshot")));
    const dir = "apps/ontology-diagram-editor/test/e2e";
    const count = (text, pattern) => (text.match(pattern) ?? []).length;
    for (const file of fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(".spec.ts"))) {
      const text = read(`${dir}/${file}`);
      assert.equal(count(text, /tag: "@mac-screenshot"/g), count(text, /toHaveScreenshot\(/g), `${file}: one tag per screenshot`);
    }
  });

  it("AC-3: one check that always reports is required on main", () => {
    const { e2e } = workflow().jobs;
    assert.equal(e2e.name, "E2E tests");
    assert.equal(e2e.if, "always()");
    assert.equal(e2e.needs, "browser");
    assert.match(read("tools/bootstrap-github.sh"), /contexts: \[[^\]]*"E2E tests"[^\]]*\]/);
  });
});
