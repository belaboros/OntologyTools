import { describe, expect, it } from "vitest";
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
});
