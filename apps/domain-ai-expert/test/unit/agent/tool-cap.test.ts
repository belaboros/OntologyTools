import { describe, expect, it } from "vitest";
import { only, recording, setup } from "../../support/agent.ts";

describe("tool-call cap (FR-6, AC-6)", () => {
  it("stops after the configured number of tool calls and says the cap was reached", async () => {
    const { model, ask } = setup(recording("tool-forever.json"), { maxToolCalls: 3 });
    const events = await ask("How does promotion work?");
    const calls = only(events, "tool_call");
    expect(calls).toHaveLength(3);
    for (const c of calls) expect(c).toMatchObject({ name: "search", input: { terms: ["promotion"], limit: 3 }, ok: true });
    expect(model.requests).toHaveLength(4);
    expect(model.requests.slice(0, 3).every((r) => !r.noTools)).toBe(true);
    expect(model.requests[3]!.noTools).toBe(true);
    const answer = only(events, "answer")[0]!;
    expect(answer.capReached).toBe(true);
    expect(answer.notice).toMatch(/cap of 3 tool calls/);
  });

  it("answers every tool_use block of the last step so the history stays valid", async () => {
    const { conversation, ask } = setup(recording("tool-forever.json"), { maxToolCalls: 1 });
    await ask("x");
    const history = conversation.messages();
    const last = history.at(-1)!;
    expect(last.role).toBe("user");
    expect(JSON.stringify(last.content)).toContain("tool_result");
  });
});
