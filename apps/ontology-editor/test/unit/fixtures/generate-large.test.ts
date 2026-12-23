import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { largeOntology } from "../../fixtures/generate-large.ts";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

describe("largeOntology fixture generator (spec 0004 T1)", () => {
  it("default output is byte-identical to the one before spec 0004", () => {
    const { text, elements } = largeOntology();
    expect(sha256(text)).toBe("787322472f37f71d1f6a0b032129cd3b8d5660e6d3a254c76cee16da691bba6e");
    expect(elements).toBe(208);
  });

  it("{ hasValue: 20 } adds 20 marked hasValue restrictions", () => {
    const { text, elements } = largeOntology({ hasValue: 20 });
    expect(text.match(/owl:hasValue/g)).toHaveLength(20);
    expect(elements).toBe(228);
  });
});
