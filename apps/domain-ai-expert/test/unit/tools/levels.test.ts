import { describe, expect, it } from "vitest";
import { runTool, type ToolScope } from "../../../src/tools/index.ts";
import { evidenceFor } from "../../support/reasoning.ts";

const L = "http://example.org/levels#";
const evidence = evidenceFor("levels.ttl");
const level1: ToolScope = { level: 1, showTechnical: false, named: new Set() };

function out(scope: ToolScope, tool: string, input: unknown): string {
  const r = runTool(evidence, scope, tool, input);
  if (!r.ok) throw new Error(r.error);
  return JSON.stringify(r.output);
}

const ALL_CALLS: [string, unknown][] = [
  ["search", { terms: ["environment", "promotion", "gate", "sandbox"], limit: 25 }],
  ["describe", { iri: ":Environment" }],
  ["describe", { iri: ":Sandbox" }],
  ["describe", { iri: ":QuickPromotion" }],
  ["neighbours", { iri: ":Environment", depth: 3 }],
];

describe("teacher level filter (FR-14, AC-13)", () => {
  it("at level 1, no element above level 1 reaches the model through any tool", () => {
    const text = ALL_CALLS.map(([tool, input]) => out(level1, tool, input)).join("\n");
    for (const above of [":Promotion\"", ":PromotionGate", ":GateImplementation", ":targets"]) expect(text).not.toContain(above);
    expect(text).toContain(":Sandbox");
    expect(text).toContain(":Environment");
  });

  it("leaves chains out below the technical level", () => {
    const text = out(level1, "describe", { iri: ":QuickPromotion" });
    expect(text).not.toContain("\"chain\"");
    const technical = out({ level: 3, showTechnical: true, named: new Set() }, "describe", { iri: ":QuickPromotion" });
    expect(technical).toContain("\"chain\"");
  });

  it("lets an element the user named through, whatever its level", () => {
    const named: ToolScope = { ...level1, named: new Set([`${L}PromotionGate`]) };
    expect(out(named, "describe", { iri: ":PromotionGate" })).toContain("A check before a promotion.");
    expect(out(level1, "describe", { iri: ":PromotionGate" })).toContain("hiddenByLevel");
  });

  it("at level 3 without show technical, level-4 elements stay hidden; with it they show", () => {
    const l3: ToolScope = { level: 3, showTechnical: false, named: new Set() };
    expect(out(l3, "search", { terms: ["gate"], limit: 25 })).not.toContain(":GateImplementation");
    expect(out({ ...l3, showTechnical: true }, "search", { terms: ["gate"], limit: 25 })).toContain(":GateImplementation");
  });
});
