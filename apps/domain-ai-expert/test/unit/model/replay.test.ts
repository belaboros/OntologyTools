import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseRecording, ModelError, RecordingModelClient, ReplayModelClient, type ModelEvent, type ModelRequest } from "../../../src/model/index.ts";
import { FIXTURES } from "../../support/fixtures.ts";

const request: ModelRequest = { system: "s", tools: [], messages: [{ role: "user", content: "hi" }] };

async function collect(events: AsyncIterable<ModelEvent>): Promise<ModelEvent[]> {
  const out: ModelEvent[] = [];
  for await (const e of events) out.push(e);
  return out;
}

describe("ReplayModelClient (FR-17 stream source)", () => {
  it("streams a recorded answer as several text deltas, then the final message", async () => {
    const client = new ReplayModelClient(parseRecording(readFileSync(path.join(FIXTURES, "recordings", "three-citations.json"), "utf8")));
    const events = await collect(client.stream(request));
    const deltas = events.filter((e) => e.type === "text_delta");
    expect(deltas.length).toBeGreaterThan(1);
    const final = events.at(-1)!;
    expect(final.type).toBe("final");
    if (final.type !== "final") return;
    const text = final.message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    expect(deltas.map((d) => (d.type === "text_delta" ? d.text : "")).join("")).toBe(text);
    expect(final.message.stop_reason).toBe("end_turn");
    expect(final.message.usage.output_tokens).toBe(80);
  });

  it("records every request it receives and replays responses in order", async () => {
    const client = new ReplayModelClient({ responses: [
      { content: [{ type: "text", text: "one" }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } },
      { content: [{ type: "text", text: "two" }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } },
    ] });
    await collect(client.stream(request));
    const second = await collect(client.stream({ ...request, messages: [{ role: "user", content: "again" }] }));
    expect(client.requests).toHaveLength(2);
    expect(client.requests[1]!.messages).toEqual([{ role: "user", content: "again" }]);
    expect(second.at(-1)?.type === "final" && second.at(-1)).toBeTruthy();
  });

  it("repeats the last response forever when the recording loops, and fails clearly when it runs out", async () => {
    const looping = new ReplayModelClient({ loop: true, responses: [{ content: [{ type: "text", text: "x" }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } }] });
    for (let i = 0; i < 3; i += 1) await collect(looping.stream(request));
    const once = new ReplayModelClient({ responses: [] });
    await expect(collect(once.stream(request))).rejects.toThrow(/no more recorded responses/);
  });

  it("throws a recorded error as a ModelError", async () => {
    const client = new ReplayModelClient({ responses: [{ error: { kind: "rate_limit", message: "slow down" } }] });
    await expect(collect(client.stream(request))).rejects.toBeInstanceOf(ModelError);
  });
});

describe("RecordingModelClient (eval --record)", () => {
  it("keeps the responses of the wrapped client in the replay format", async () => {
    const inner = new ReplayModelClient(parseRecording(readFileSync(path.join(FIXTURES, "recordings", "three-citations.json"), "utf8")));
    const recorder = new RecordingModelClient(inner, "test run");
    await collect(recorder.stream(request));
    const text = recorder.serialize();
    const saved = JSON.parse(text) as { description: string; responses: unknown[] };
    expect(saved.description).toBe("test run");
    expect(saved.responses).toHaveLength(1);
    const replayed = await collect(new ReplayModelClient(parseRecording(text)).stream(request));
    expect(replayed.at(-1)?.type).toBe("final");
  });
});
