// Test helpers for the session: load a fixture with a replayed model.
import { ReplayModelClient, type Recording } from "../../src/model/index.ts";
import { loadSession, type Session, type SessionConfig } from "../../src/session/index.ts";
import { fixture } from "./fixtures.ts";

export function config(rec: Recording, overrides: Partial<SessionConfig> = {}): SessionConfig & { model: ReplayModelClient } {
  const model = new ReplayModelClient(rec);
  return { model, modelId: "claude-opus-5-5", maxToolCalls: 10, maxFileBytes: 2_000_000, env: {}, ...overrides } as SessionConfig & { model: ReplayModelClient };
}

export function session(name: string, rec: Recording = { responses: [] }): { session: Session; model: ReplayModelClient } {
  const cfg = config(rec);
  const result = loadSession(name, fixture(name), cfg);
  if (!result.ok) throw new Error(result.error);
  return { session: result.session, model: cfg.model };
}
