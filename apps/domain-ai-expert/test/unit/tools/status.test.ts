import { describe, expect, it } from "vitest";
import { runTool, type ToolScope } from "../../../src/tools/index.ts";
import { evidenceFor, FULL_SCOPE } from "../../support/reasoning.ts";

const scope: ToolScope = FULL_SCOPE;

function everything(name: string, calls: [string, unknown][]): string {
  const evidence = evidenceFor(name);
  return calls
    .map(([tool, input]) => {
      const result = runTool(evidence, scope, tool, input);
      if (!result.ok) throw new Error(result.error);
      return JSON.stringify(result.output);
    })
    .join("\n");
}

describe("status in tool results (FR-12, AC-11)", () => {
  const out = everything("status.ttl", [
    ["search", { terms: ["pipeline", "legacy", "old"], limit: 25 }],
    ["describe", { iri: ":Pipeline" }],
    ["describe", { iri: ":BatchPipeline" }],
    ["describe", { iri: ":nightly" }],
    ["describe", { iri: ":StreamingPipeline" }],
    ["neighbours", { iri: ":Pipeline", depth: 3 }],
  ]);

  it("never returns an EXCLUDED element, not even inside a chain", () => {
    expect(out).not.toMatch(/LegacyPipeline/);
  });

  it("labels DRAFT evidence unconfirmed", () => {
    const evidence = evidenceFor("status.ttl");
    const r = runTool(evidence, scope, "describe", { iri: ":StreamingPipeline" });
    expect(r.ok && JSON.stringify(r.output)).toMatch(/"unconfirmed":true/);
    const s = runTool(evidence, scope, "search", { terms: ["streaming"], limit: 5 });
    expect(s.ok && (s.output as { results: { unconfirmed?: boolean }[] }).results[0]!.unconfirmed).toBe(true);
  });

  it("shows no unconfirmed labels for a file without status annotations", () => {
    const plain = everything("no-annotations.ttl", [
      ["search", { terms: ["pipeline"], limit: 25 }],
      ["describe", { iri: ":Pipeline" }],
      ["describe", { iri: ":StreamingPipeline" }],
      ["neighbours", { iri: ":Pipeline", depth: 2 }],
    ]);
    expect(plain).not.toMatch(/unconfirmed/);
  });
});
