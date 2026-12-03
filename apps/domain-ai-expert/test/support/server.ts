// Test helpers for the server: start it on a free port over the fixtures folder.
import type { ModelClient } from "../../src/model/index.ts";
import { createLogger, parseConfig, startServer, type RunningServer, type ServerConfig } from "../../src/server/index.ts";
import { FIXTURES } from "./fixtures.ts";

export async function start(model: ModelClient, overrides: Partial<ServerConfig> = {}, logLines: string[] = [], env: Record<string, string> = {}): Promise<RunningServer> {
  const parsed = parseConfig([], { SHARED_DATA_DIR: ".", DOMAIN_EXPERT_PORT: "0", ...env }, FIXTURES, FIXTURES);
  if (!parsed.ok) throw new Error(parsed.error);
  const logger = createLogger({ LOG_LEVEL: "debug", ...env }, (line) => logLines.push(line));
  return startServer({ config: { ...parsed.config, root: FIXTURES, ...overrides }, uiDir: "/nonexistent-ui", model, logger });
}

export async function post(server: RunningServer, route: string, body: unknown): Promise<Response> {
  return fetch(new URL(route, server.url), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}
