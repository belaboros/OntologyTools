import Anthropic from "@anthropic-ai/sdk";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { AnthropicModelClient } from "../../../src/model/index.ts";
import { post, start } from "../../support/server.ts";

const KEY = "sk-ant-test-LEAKCHECK";

// A fake Claude API on 127.0.0.1 that rejects the key and, worst case, echoes it in its error message.
async function fakeApi(): Promise<{ url: string; close: () => void; sawKey: () => boolean }> {
  let saw = false;
  const server = createServer((req, res) => {
    if (req.headers["x-api-key"] === KEY || req.headers.authorization === `Bearer ${KEY}`) saw = true;
    req.resume();
    res.writeHead(401, { "content-type": "application/json" });
    res.end(JSON.stringify({ type: "error", error: { type: "authentication_error", message: `invalid x-api-key ${KEY}` } }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close(), sawKey: () => saw };
}

describe("the API key never leaves the server (AC-21)", () => {
  it("appears in no response body, header or log line, even when the API error echoes it", async () => {
    const api = await fakeApi();
    const sdk = new Anthropic({ apiKey: KEY, baseURL: api.url, maxRetries: 0 });
    const model = new AnthropicModelClient({ model: "claude-opus-5-5", effort: "medium", fallbacks: true, maxTokens: 64000 }, sdk);
    const logs: string[] = [];
    const server = await start(model, {}, logs, { ANTHROPIC_API_KEY: KEY });
    const seen: string[] = [];
    const record = async (res: Response) => {
      seen.push(JSON.stringify([...res.headers.entries()]), await res.text());
    };
    try {
      await record(await fetch(new URL("/api/files", server.url)));
      await record(await post(server, "/api/session", { path: "acme-v2.owl.ttl" }));
      await record(await post(server, "/api/chat", { message: "What is LAB?", level: 3, showTechnical: false }));
      await record(await fetch(new URL("/api/element?iri=:LAB", server.url)));
      await record(await fetch(new URL("/api/export", server.url)));
      await record(await post(server, "/api/conversation/new", {}));
      await record(await fetch(new URL("/", server.url)));
      await record(await fetch(new URL("/api/nope", server.url)));
    } finally {
      await server.close();
      api.close();
    }
    expect(api.sawKey()).toBe(true);
    expect(seen.join("\n")).toContain("event: error");
    expect(seen.join("\n")).not.toContain(KEY);
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join("\n")).not.toContain(KEY);
  });

  it("redacts the key if any log message contains it", async () => {
    const { createLogger } = await import("../../../src/server/index.ts");
    const lines: string[] = [];
    createLogger({ ANTHROPIC_API_KEY: KEY, LOG_LEVEL: "info" }, (l) => lines.push(l)).error(`oops ${KEY}`);
    expect(lines.join("")).not.toContain(KEY);
    expect(lines.join("")).toContain("[redacted]");
  });
});
