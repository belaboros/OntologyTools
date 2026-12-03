import { describe, expect, it } from "vitest";
import { runTool, TOOL_DEFINITIONS } from "../../../src/tools/index.ts";
import { evidenceFor, FULL_SCOPE } from "../../support/reasoning.ts";

const evidence = evidenceFor("acme-v2.owl.ttl");

interface Hit {
  iri: string;
  label?: string;
  matched: string;
  score: number;
}

function search(terms: string[], limit = 10): Hit[] {
  const result = runTool(evidence, FULL_SCOPE, "search", { terms, limit });
  if (!result.ok) throw new Error(result.error);
  return (result.output as { results: Hit[] }).results;
}

describe("tool definitions (FR-6)", () => {
  it("defines the four tools with strict schemas that forbid extra properties", () => {
    expect(TOOL_DEFINITIONS.map((t) => t.name)).toEqual(["search", "describe", "neighbours", "check_statement"]);
    for (const t of TOOL_DEFINITIONS) {
      expect(t.strict).toBe(true);
      expect(t.input_schema.additionalProperties).toBe(false);
      expect(t.input_schema.required).toEqual(Object.keys(t.input_schema.properties));
    }
  });

  it("rejects input that does not match the schema", () => {
    expect(runTool(evidence, FULL_SCOPE, "search", { terms: "x", limit: 3 }).ok).toBe(false);
    expect(runTool(evidence, FULL_SCOPE, "search", { terms: ["x"], limit: 3, extra: 1 }).ok).toBe(false);
    expect(runTool(evidence, FULL_SCOPE, "nope", {}).ok).toBe(false);
  });
});

describe("search (FR-4, AC-4)", () => {
  it("finds a term that occurs only in a skos:definition", () => {
    const hits = search(["trustable"]);
    expect(hits.map((h) => h.iri)).toEqual([":DataProduct"]);
    expect(hits[0]!.matched).toBe("skos:definition");
  });

  it("matches a mixed-case label case-insensitively", () => {
    expect(search(["ml MODEL"])[0]).toMatchObject({ iri: ":MLModel", matched: "label" });
  });

  it("matches a local name", () => {
    expect(search(["createdin"])[0]).toMatchObject({ iri: ":createdIn", matched: "local name" });
  });

  it("ranks an exact label match above partial matches", () => {
    const hits = search(["environment"], 20);
    expect(hits[0]!.iri).toBe(":Environment");
    const iris = hits.map((h) => h.iri);
    expect(iris).toContain(":fromEnvironment");
    expect(iris).toContain(":LAB");
    expect(iris.indexOf(":fromEnvironment")).toBeLessThan(iris.indexOf(":LAB"));
    for (let i = 1; i < hits.length; i += 1) expect(hits[i - 1]!.score).toBeGreaterThanOrEqual(hits[i]!.score);
  });

  it("respects the limit and returns nothing for an absent topic", () => {
    expect(search(["environment"], 2)).toHaveLength(2);
    expect(search(["kubernetes"])).toEqual([]);
  });
});
