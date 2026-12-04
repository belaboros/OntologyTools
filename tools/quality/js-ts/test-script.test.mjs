// Tests of the root `npm test` script (spec 0012, AC-5): the repo-tooling tests (test:tools) run even
// when a workspace test fails, and the result fails if either part failed. Runs the script's command
// with a stub `npm` first on PATH, so no real test runs.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const TEST = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).scripts.test;

describe("root npm test runs workspaces and tools (spec 0012, AC-5)", () => {
  let dir;
  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "npm-test-"));
    // The stub logs its arguments and fails for the script named in FAIL.
    fs.writeFileSync(path.join(dir, "npm"),
      '#!/bin/sh\necho "$*" >>"$LOG"\nfor a in "$@"; do [ "$a" = "$FAIL" ] && exit 1; done\nexit 0\n', { mode: 0o755 });
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  /** Runs the root test script; returns its exit code and the npm calls it made. */
  function run(fail) {
    const log = path.join(dir, `log-${fail || "none"}`);
    const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, LOG: log, FAIL: fail };
    const r = spawnSync("sh", ["-c", TEST], { cwd: ROOT, env, encoding: "utf8" });
    return { code: r.status, calls: fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n") : [] };
  }

  it("a failing workspace test still runs test:tools, and the result fails", () => {
    const { code, calls } = run("test:workspaces");
    assert.notEqual(code, 0);
    assert.ok(calls.some((c) => c.includes("test:tools")), `test:tools ran: ${calls}`);
  });

  it("failing tools tests fail the result", () => {
    assert.notEqual(run("test:tools").code, 0);
  });

  it("all parts passing gives exit 0", () => {
    const { code, calls } = run("");
    assert.equal(code, 0);
    assert.deepEqual(calls.map((c) => c.split(" ").pop()), ["test:workspaces", "test:tools"]);
  });
});
