import { describe, expect, it } from "vitest";
import type { Recording } from "../../../src/model/index.ts";
import { only, setup } from "../../support/agent.ts";

const ok = { content: [{ type: "text", text: "Fine. [[:LAB a :Environment]]" }], stop_reason: "end_turn" as const, usage: { input_tokens: 1, output_tokens: 1 } };

describe("errors keep the conversation (spec edge case)", () => {
  for (const kind of ["rate_limit", "auth", "connection"] as const) {
    it(`a ${kind} error shows for the turn, the history stays as it was and a retry works`, async () => {
      const rec: Recording = { responses: [ok, { error: { kind, message: `${kind} happened` } }, ok] };
      const { conversation, ask } = setup(rec);
      await ask("first");
      const before = JSON.stringify(conversation.messages());
      const events = await ask("second");
      expect(only(events, "error")[0]).toMatchObject({ kind, message: `${kind} happened` });
      expect(only(events, "answer")).toEqual([]);
      expect(JSON.stringify(conversation.messages())).toBe(before);
      const retry = await ask("second");
      expect(only(retry, "answer")).toHaveLength(1);
    });
  }

  it("a refusal or max_tokens stop ends the turn with a clear error", async () => {
    for (const stop of ["refusal", "max_tokens"] as const) {
      const rec: Recording = { responses: [{ content: [{ type: "text", text: "..." }], stop_reason: stop, usage: { input_tokens: 1, output_tokens: 1 } }] };
      const { conversation, ask } = setup(rec);
      const events = await ask("q");
      expect(only(events, "error")[0]!.kind).toBe(stop);
      expect(conversation.messages()).toEqual([]);
    }
  });
});
