// Tests of the Claude PostToolUse lint hook (spec 0012, AC-4): it stops with the install command when
// ESLint is missing, and leaves files outside the project alone.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const HOOK = path.join(ROOT, "tools/quality/js-ts/lint-edited-file.sh");

/** Runs the hook for `file` with CLAUDE_PROJECT_DIR set to `project`. */
function hook(project, file) {
  const r = spawnSync(HOOK, [], {
    input: JSON.stringify({ tool_input: { file_path: file } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: project },
    encoding: "utf8",
  });
  return { code: r.status, err: r.stderr };
}

describe("lint-edited-file.sh (spec 0012, AC-4)", () => {
  let tmp;
  before(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lint-hook-"));
    fs.mkdirSync(path.join(tmp, "project/src"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "project/src/a.ts"), "export const a = 1;\n");
    fs.writeFileSync(path.join(tmp, "outside.mjs"), "export const b = 2;\n");
  });
  after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it("exits 2 and names npm ci when ESLint is not installed", () => {
    const { code, err } = hook(path.join(tmp, "project"), path.join(tmp, "project/src/a.ts"));
    assert.equal(code, 2);
    assert.match(err, /npm ci/);
  });

  it("exits 0 silently for a file outside the project", () => {
    const { code, err } = hook(ROOT, path.join(tmp, "outside.mjs"));
    assert.equal(code, 0);
    assert.equal(err, "");
  });

  it("treats a project file reached through a symlinked path as inside the project", () => {
    const link = path.join(tmp, "link");
    fs.symlinkSync(path.join(tmp, "project"), link);
    // Project dir given by its real path, the file through the symlink: ESLint is missing there, so
    // an inside file must get exit 2; a file wrongly seen as outside would exit 0.
    const { code } = hook(fs.realpathSync(path.join(tmp, "project")), path.join(link, "src/a.ts"));
    assert.equal(code, 2);
  });

  it("still lints a clean file inside the project with exit 0", () => {
    assert.equal(hook(ROOT, path.join(ROOT, "tools/quality/gate.test.mjs")).code, 0);
  });
});
