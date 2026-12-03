import { describe, expect, it } from "vitest";
import type { Recording } from "../../../src/model/index.ts";
import { setup } from "../../support/agent.ts";

const reply = (text: string) => ({ content: [{ type: "text", text }], stop_reason: "end_turn" as const, usage: { input_tokens: 10, output_tokens: 5 } });
const rec: Recording = { responses: [reply("A Dashboard is a PlatformResource [[:Dashboard rdfs:subClassOf :PlatformResource]]."), reply("It has none. [[not-covered: subclasses of Dashboard]]"), reply("Fresh start.")] };

describe("multi-turn conversation (FR-13, AC-12)", () => {
  it("sends the earlier turns with a follow-up question, and none after a new conversation", async () => {
    const { model, conversation, ask } = setup(rec);
    await ask("What is a Dashboard?");
    await ask("and its subclasses?");
    const followUp = JSON.stringify(model.requests[1]!.messages);
    expect(followUp).toContain("What is a Dashboard?");
    expect(followUp).toContain("A Dashboard is a PlatformResource");
    expect(followUp).toContain("and its subclasses?");
    conversation.reset();
    await ask("Hello again");
    const fresh = JSON.stringify(model.requests[2]!.messages);
    expect(fresh).not.toContain("What is a Dashboard?");
    expect(model.requests[2]!.messages).toHaveLength(1);
  });

  it("adds a level change as a mid-conversation system message after the user message", async () => {
    const { model, ask } = setup(rec);
    await ask("What is a Dashboard?", "Teacher level is now 1.");
    const messages = model.requests[0]!.messages;
    expect(messages.map((m) => m.role)).toEqual(["user", "system"]);
  });
});
