import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { writeAtomic } from "../../../src/server/index.ts";
import { removeRoot, tempRoot } from "../../support/server.ts";

describe("atomic layout write (NFR reliability, AC-26)", () => {
  let root: string;
  afterEach(() => removeRoot(root));

  it("writes the new content and leaves no temp file", async () => {
    root = tempRoot({ "x.owl.layout.json": "old\n" });
    await writeAtomic(join(root, "x.owl.layout.json"), "new\n");
    expect(readFileSync(join(root, "x.owl.layout.json"), "utf8")).toBe("new\n");
    expect(readdirSync(root)).toEqual(["x.owl.layout.json"]);
  });

  it("failure after the write starts leaves the old file intact and no temp file", async () => {
    root = tempRoot({ "x.owl.layout.json": "old\n" });
    const fault = { afterPartialWrite: () => Promise.reject(new Error("disk full")) };
    await expect(writeAtomic(join(root, "x.owl.layout.json"), "new content that is long\n", fault)).rejects.toThrow("disk full");
    expect(readFileSync(join(root, "x.owl.layout.json"), "utf8")).toBe("old\n");
    expect(readdirSync(root)).toEqual(["x.owl.layout.json"]);
  });

  it("concurrent readers see old or new, never partial", async () => {
    root = tempRoot();
    const file = join(root, "x.owl.layout.json");
    const versions = [`${"a".repeat(200_000)}\n`, `${"b".repeat(300_000)}\n`];
    writeFileSync(file, versions[0]!);
    let writing = true;
    const seen = new Set<string>();
    const reader = (async () => {
      while (writing) seen.add(await readFile(file, "utf8"));
    })();
    for (let i = 0; i < 30; i++) await writeAtomic(file, versions[i % 2]!);
    writing = false;
    await reader;
    for (const text of seen) expect(versions).toContain(text);
    expect(seen.size).toBeGreaterThanOrEqual(1);
  });
});
