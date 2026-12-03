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

  it("exits 2 with the UAT options too (spec 0010, AC-13)", () => {
    const args = ["--golden", "eval/golden.yaml", "--ontology", "test/fixtures/acme-v2.owl.ttl", "--pass-rate", "100"];
    const run = spawnSync(process.execPath, ["src/eval/main.ts", ...args], { cwd: APP, encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" } });
    expect(run.status).toBe(2);
    expect(run.stderr).toMatch(/ANTHROPIC_API_KEY is not set/);
  });

  it("--offline needs no key: the committed golden set on acme-v2 exits 0 (spec 0010, FR-12)", () => {
    const run = spawnSync(process.execPath, ["src/eval/main.ts", "--offline"], { cwd: APP, encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" } });
    expect(run.status, run.stdout + run.stderr).toBe(0);
    expect(run.stdout).toMatch(/^PASS S1-true-stated$/m);
    expect(run.stdout).not.toMatch(/^FAIL/m);
  });

  it("--offline names a golden file it cannot read and exits 1", () => {
    const run = spawnSync(process.execPath, ["src/eval/main.ts", "--offline", "--golden", "no/such.yaml"], { cwd: APP, encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" } });
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/no\/such\.yaml/);
  });

  it("a live run names a golden file it cannot read and exits 1 before any call", () => {
    const run = spawnSync(process.execPath, ["src/eval/main.ts", "--golden", "no/such.yaml"], { cwd: APP, encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ANTHROPIC_API_KEY: "sk-ant-test-unused" } });
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/^domain-ai-expert eval: .*no\/such\.yaml/m);
  });

  it("exits 64 on an unknown option", () => {
    const run = spawnSync(process.execPath, ["src/eval/main.ts", "--nope"], { cwd: APP, encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ANTHROPIC_API_KEY: "sk-ant-test-unused" } });
    expect(run.status).toBe(64);
  });
});
