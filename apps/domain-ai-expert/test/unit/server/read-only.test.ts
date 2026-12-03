import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ReplayModelClient } from "../../../src/model/index.ts";
import { FIXTURES } from "../../support/fixtures.ts";
import { post, start } from "../../support/server.ts";

describe("the ontology file is never written (FR-2, AC-2)", () => {
  it("keeps the file's bytes and modification time after load, chat and export", async () => {
    const file = path.join(FIXTURES, "acme-v2.owl.ttl");
    const bytes = readFileSync(file);
    const mtime = statSync(file).mtimeMs;
    const server = await start(new ReplayModelClient({ responses: [{ content: [{ type: "text", text: "Yes [[:LAB a :Environment]]." }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } }] }));
    try {
      expect((await post(server, "/api/session", { path: "acme-v2.owl.ttl" })).status).toBe(200);
      const chat = await post(server, "/api/chat", { message: "Is LAB an environment?", level: 3, showTechnical: false });
      expect(await chat.text()).toContain("event: answer");
      const md = await fetch(new URL("/api/export", server.url));
      expect(md.headers.get("content-type")).toMatch(/markdown/);
      expect(await md.text()).toContain("Is LAB an environment?");
    } finally {
      await server.close();
    }
    expect(readFileSync(file).equals(bytes)).toBe(true);
    expect(statSync(file).mtimeMs).toBe(mtime);
  });

  it("reports a syntax error with its line and starts no session", async () => {
    const server = await start(new ReplayModelClient({ responses: [] }));
    try {
      const res = await post(server, "/api/session", { path: "syntax-error.ttl" });
      const body = (await res.json()) as { ok: boolean; line?: number };
      expect(body.ok).toBe(false);
      expect(body.line).toBeGreaterThanOrEqual(6);
      expect((await post(server, "/api/chat", { message: "x", level: 3, showTechnical: false })).status).toBe(409);
    } finally {
      await server.close();
    }
  });
});
