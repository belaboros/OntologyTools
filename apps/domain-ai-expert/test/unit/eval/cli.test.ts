import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseEvalArgs, type EvalPlan } from "../../../src/eval/index.ts";

const APP = "/repo/apps/domain-ai-expert";
const CWD = "/repo";
const parse = (...argv: string[]) => parseEvalArgs(argv, CWD, APP);
const plan = (...argv: string[]): EvalPlan => {
  const result = parse(...argv);
  if ("error" in result) throw new Error(result.error);
  return result;
};

describe("parseEvalArgs (spec 0010, AC-13)", () => {
  it("defaults to the committed golden set, the acme-v2 fixture and 90 %", () => {
    expect(plan()).toEqual({ golden: path.join(APP, "eval/golden.yaml"), ontology: path.join(APP, "test/fixtures/acme-v2.owl.ttl"), passRate: 0.9, offline: false });
  });

  it("resolves --golden and --ontology against the directory npm started in", () => {
    const p = plan("--golden", "data/x/UAT/uat.yaml", "--ontology", "/abs/v3.ttl");
    expect(p.golden).toBe("/repo/data/x/UAT/uat.yaml");
    expect(p.ontology).toBe("/abs/v3.ttl");
  });

  it("reads --pass-rate as a percentage", () => {
    expect(plan("--pass-rate", "100").passRate).toBe(1);
    expect(plan("--pass-rate", "0").passRate).toBe(0);
    expect(plan("--pass-rate", "87.5").passRate).toBe(0.875);
  });

  it("reads --offline, --only and --record", () => {
    const p = plan("--offline", "--only", "S1, Q2-x", "--record", "out/rec");
    expect(p).toMatchObject({ offline: true, only: ["S1", "Q2-x"], record: "/repo/out/rec" });
  });

  it.each([["--pass-rate", "101"], ["--pass-rate", "-1"], ["--pass-rate", "abc"], ["--pass-rate"], ["--golden"], ["--nope"], ["positional"]])("rejects %j", (...argv) => {
    expect(parse(...argv)).toHaveProperty("error");
  });
});
