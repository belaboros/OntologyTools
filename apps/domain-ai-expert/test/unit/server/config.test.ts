import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseConfig } from "../../../src/server/index.ts";
import { FIXTURES } from "../../support/fixtures.ts";

const repo = path.resolve(FIXTURES, "../../../..");

describe("command line and environment (FR-1)", () => {
  it("defaults the start folder to SHARED_DATA_DIR resolved against the repo root", () => {
    const r = parseConfig([], { SHARED_DATA_DIR: "data", REPO_ROOT: repo }, repo, repo);
    expect(r.ok && r.config).toMatchObject({ root: path.join(repo, "data"), port: 5179, openBrowser: true, maxToolCalls: 10, maxFileBytes: 2_000_000, effort: "medium", fallbacks: true, modelId: "claude-opus-5-5" });
  });

  it("accepts a file inside the root and refuses one outside it", () => {
    const ok = parseConfig(["acme-v2.owl.ttl", "--root", FIXTURES], {}, FIXTURES, repo);
    expect(ok.ok && ok.config.file).toBe("acme-v2.owl.ttl");
    const outside = parseConfig([path.join(repo, "package.json"), "--root", FIXTURES], {}, FIXTURES, repo);
    expect(outside.ok).toBe(false);
  });

  it("reads the app variables and rejects bad values", () => {
    const r = parseConfig([], { SHARED_DATA_DIR: ".", DOMAIN_EXPERT_PORT: "0", DOMAIN_EXPERT_MAX_TOOL_CALLS: "4", DOMAIN_EXPERT_EFFORT: "high", DOMAIN_EXPERT_FALLBACKS: "off", CLAUDE_MODEL: "claude-sonnet-5-5", DOMAIN_EXPERT_OPEN_BROWSER: "false" }, FIXTURES, FIXTURES);
    expect(r.ok && r.config).toMatchObject({ port: 0, maxToolCalls: 4, effort: "high", fallbacks: false, modelId: "claude-sonnet-5-5", openBrowser: false });
    expect(parseConfig([], { SHARED_DATA_DIR: ".", DOMAIN_EXPERT_EFFORT: "extreme" }, FIXTURES, FIXTURES).ok).toBe(false);
    expect(parseConfig([], { SHARED_DATA_DIR: ".", DOMAIN_EXPERT_PORT: "99999" }, FIXTURES, FIXTURES).ok).toBe(false);
    expect(parseConfig([], { SHARED_DATA_DIR: ".", DOMAIN_EXPERT_MAX_TOOL_CALLS: "0" }, FIXTURES, FIXTURES).ok).toBe(false);
    expect(parseConfig(["--nope"], { SHARED_DATA_DIR: "." }, FIXTURES, FIXTURES).ok).toBe(false);
  });
});

describe("a missing start folder", () => {
  it("is refused with a clear message", () => {
    const r = parseConfig([], { SHARED_DATA_DIR: "no-such-folder" }, FIXTURES, FIXTURES);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/not a folder/);
  });
});
