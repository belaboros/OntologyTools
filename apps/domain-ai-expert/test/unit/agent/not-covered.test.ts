import { describe, expect, it } from "vitest";
import { only, recording, setup } from "../../support/agent.ts";

describe("not covered (FR-10, AC-9 deterministic part)", () => {
  it("parses the marker, cites nothing and lists the searches that ran", async () => {
    const { ask } = setup(recording("not-covered.json"));
    const events = await ask("How do I deploy to Kubernetes?");
    const answer = only(events, "answer")[0]!;
    expect(answer.notCovered).toBe("anything about Kubernetes or container clusters");
    expect(answer.citations).toEqual([]);
    expect(answer.searches).toEqual([["kubernetes", "cluster"]]);
    expect(answer.flagged).toBe(false);
    expect(only(events, "text_delta").map((e) => e.text).join("")).toContain("does not cover Kubernetes");
  });
});
