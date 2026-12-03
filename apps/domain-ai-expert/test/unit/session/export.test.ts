import { describe, expect, it } from "vitest";
import type { StreamEvent, ToolCallEvent } from "../../../src/api/index.ts";
import type { Recording } from "../../../src/model/index.ts";
import { session } from "../../support/session.ts";

const rec: Recording = {
  responses: [
    { content: [{ type: "text", text: "A Dashboard is a PlatformResource [[:Dashboard rdfs:subClassOf :PlatformResource]]. LAB → DEV is a process step [[:LAB_to_DEV rdfs:subClassOf :ProcessStep]]." }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 5 } },
    { content: [{ type: "text", text: "Not in the ontology. [[not-covered: Kubernetes]]" }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 5 } },
  ],
};

describe("Markdown export (FR-20, AC-19)", () => {
  it("contains every question, answer, citation and chain", async () => {
    const { session: s } = session("acme-v2.owl.ttl", rec);
    await s.chat({ message: "What is a Dashboard?", level: 3, showTechnical: false }, () => undefined);
    await s.chat({ message: "What about Kubernetes?", level: 3, showTechnical: false }, () => undefined);
    const md = s.exportMarkdown();
    expect(md).toContain("What is a Dashboard?");
    expect(md).toContain("What about Kubernetes?");
    expect(md).toContain("A Dashboard is a PlatformResource");
    expect(md).toContain("Not in the ontology.");
    expect(md).toContain("`:Dashboard rdfs:subClassOf :PlatformResource` (stated)");
    expect(md).toContain("`:LAB_to_DEV rdfs:subClassOf :ProcessStep` (inferred)");
    expect(md).toMatch(/scm-sco/);
    expect(md).toContain("`:PromotionStep rdfs:subClassOf :ProcessStep`");
    expect(md).toContain("Not covered: Kubernetes");
  });

  it("adds each turn's steps with their inputs and errors (spec 0009, FR-15, AC-20)", async () => {
    const steps: Recording = {
      responses: [
        { content: [{ type: "tool_use", id: "t1", name: "search", input: { terms: ["dashboard"], limit: 10 } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 5 } },
        { content: [{ type: "tool_use", id: "t2", name: "describe", input: { iri: ":Nope" } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 5 } },
        rec.responses[0]!,
      ],
    };
    const { session: s } = session("acme-v2.owl.ttl", steps);
    const events: StreamEvent[] = [];
    await s.chat({ message: "What is a Dashboard?", level: 3, showTechnical: false }, (e) => events.push(e));
    const failed = events.find((e): e is ToolCallEvent => e.type === "tool_call" && !e.ok);
    expect(failed?.error).toBeTruthy();
    const md = s.exportMarkdown();
    expect(md).toContain("Steps:");
    expect(md).toContain('1. search `{"terms":["dashboard"],"limit":10}`');
    expect(md).toContain(`2. describe \`{"iri":":Nope"}\`: failed: ${failed!.error}`);
    expect(md.indexOf("Steps:")).toBeLessThan(md.indexOf("A Dashboard is a PlatformResource"));
    expect(md).toContain("`:Dashboard rdfs:subClassOf :PlatformResource` (stated)");
    expect(md).toContain("`:LAB_to_DEV rdfs:subClassOf :ProcessStep` (inferred)");
    expect(md).toMatch(/scm-sco/);
  });

  it("writes no steps list for a turn without tool calls", async () => {
    const { session: s } = session("acme-v2.owl.ttl", rec);
    await s.chat({ message: "What is a Dashboard?", level: 3, showTechnical: false }, () => undefined);
    expect(s.exportMarkdown()).not.toContain("Steps:");
  });
});
