import { describe, expect, it } from "vitest";
import { parseOntology } from "../../../src/graph/index.ts";
import { fixture } from "../../support/fixtures.ts";

describe("parseOntology errors (AC-2)", () => {
  it("returns the parse error with its line number", () => {
    const result = parseOntology(fixture("syntax-error.ttl"));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.line).toBeGreaterThanOrEqual(6);
    expect(result.error.line).toBeLessThanOrEqual(7);
    expect(result.error.message.length).toBeGreaterThan(0);
  });

  it("reports line 1 based errors for garbage on the first line", () => {
    const result = parseOntology("this is not turtle");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.line).toBe(1);
  });
});
