// Test helpers for the expert agent: a conversation over ACME with a replayed model.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { StreamEvent } from "../../src/api/index.ts";
import { Conversation, priceFor, runTurn, type AgentConfig } from "../../src/agent/index.ts";
import { parseRecording, ReplayModelClient, type Recording } from "../../src/model/index.ts";
import type { ToolScope } from "../../src/tools/index.ts";
import { FIXTURES } from "./fixtures.ts";
import { evidenceFor } from "./reasoning.ts";

export const SCOPE: ToolScope = { level: 3, showTechnical: true, named: new Set() };
export const CONFIG: AgentConfig = { maxToolCalls: 10, model: "claude-opus-5-5", price: priceFor("claude-opus-5-5", {})! };

export function recording(name: string): Recording {
  return parseRecording(readFileSync(path.join(FIXTURES, "recordings", name), "utf8"));
}

export function setup(rec: Recording, config: Partial<AgentConfig> = {}) {
  const model = new ReplayModelClient(rec);
  const conversation = new Conversation();
  const evidence = evidenceFor("acme-v2.owl.ttl");
  const ask = async (message: string, systemNote?: string): Promise<StreamEvent[]> => {
    const events: StreamEvent[] = [];
    await runTurn({ model, evidence, config: { ...CONFIG, ...config } }, conversation, { message, scope: SCOPE, ...(systemNote ? { systemNote } : {}) }, (e) => events.push(e));
    return events;
  };
  return { model, conversation, ask };
}

export function only<T extends StreamEvent["type"]>(events: StreamEvent[], type: T): Extract<StreamEvent, { type: T }>[] {
  return events.filter((e): e is Extract<StreamEvent, { type: T }> => e.type === type);
}
