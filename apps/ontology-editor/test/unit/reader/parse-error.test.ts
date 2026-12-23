import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseTurtle } from "../../../src/reader/index.ts";

const fixture = (name: string) => readFileSync(new URL(`../../fixtures/${name}`, import.meta.url), "utf8");

describe("parseTurtle", () => {
  it("parses acme v2 into triples and its prefixes", () => {
    const result = parseTurtle(fixture("acme-v2.owl.ttl"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quads.length).toBeGreaterThan(100);
    expect(result.prefixes[""]).toBe("http://analytical.platform.acme.org#");
    expect(result.prefixes.owl).toBe("http://www.w3.org/2002/07/owl#");
  });

  it("returns the parse error with its line number", () => {
    const text = "@prefix : <http://x#> .\n:a a :B .\n:c a :D \n\n:e :f :g .\n";
    const result = parseTurtle(text);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.line).toBe(5);
    expect(result.error.message).toMatch(/line 5/);
  });

  it("reports an undefined prefix with its line", () => {
    const result = parseTurtle("@prefix : <http://x#> .\n\n:a a nope:B .\n");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.line).toBe(3);
  });

  it("parses an empty file to no triples", () => {
    expect(parseTurtle("")).toEqual({ ok: true, quads: [], prefixes: {} });
  });
});
