import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP = path.resolve(import.meta.dirname, "../../..");

describe("npm run eval without a key (AC-18)", () => {
  it("exits 2 with a clear message and calls nothing", () => {
    const run = spawnSync(process.execPath, ["src/eval/main.ts"], { cwd: APP, encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" } });
    expect(run.status).toBe(2);
    expect(run.stderr).toMatch(/ANTHROPIC_API_KEY is not set/);
  });

  it("exits 64 on an unknown option", () => {
    const run = spawnSync(process.execPath, ["src/eval/main.ts", "--nope"], { cwd: APP, encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ANTHROPIC_API_KEY: "sk-ant-test-unused" } });
    expect(run.status).toBe(64);
  });
});
