import { mkdirSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RunningServer } from "../../../src/server/index.ts";
import { http, removeRoot, serve, tempRoot } from "../../support/server.ts";
import { VARIANT_B } from "../../support/guide.ts";

describe("server binding (FR-1, NFR security)", () => {
  let root: string;
  let server: RunningServer;

  beforeAll(async () => {
    root = tempRoot({ "a.owl.ttl": "@prefix : <http://x#> .\n" });
    mkdirSync(join(root, "ui"));
    writeFileSync(join(root, "ui", "index.html"), "<!doctype html><title>ui</title>");
    server = await serve(root, { initialFile: "a.owl.ttl", uiDir: join(root, "ui") });
  });
  afterAll(async () => {
    await server.close();
    removeRoot(root);
  });

  it("binds to 127.0.0.1 only", async () => {
    expect(server.address).toBe("127.0.0.1");
    expect(server.url).toBe(`http://127.0.0.1:${server.port}/`);
    const lan = Object.values(networkInterfaces())
      .flat()
      .find((i) => i && i.family === "IPv4" && !i.internal);
    if (lan) await expect(http(server.port, "/", { address: lan.address, host: `${lan.address}:${server.port}` })).rejects.toThrow(/ECONNREFUSED|EHOSTUNREACH|ENETUNREACH/);
  });

  it("serves the UI at /", async () => {
    const reply = await http(server.port, "/");
    expect(reply.status).toBe(200);
    expect(reply.headers["content-type"]).toMatch(/text\/html/);
    expect(reply.body).toContain("<title>ui</title>");
  });

  it("rejects foreign Host headers", async () => {
    expect((await http(server.port, "/api/session", { host: "evil.example:80" })).status).toBe(421);
    expect((await http(server.port, "/api/session", { host: `localhost:${server.port}` })).status).toBe(200);
  });

  it("sends no CORS headers", async () => {
    const reply = await http(server.port, "/api/session");
    expect(reply.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("GET /api/session gives the root's display name, the initial file and the design guide", async () => {
    const reply = await http(server.port, "/api/session");
    expect(JSON.parse(reply.body)).toEqual({ root: root.split("/").pop(), initialFile: "a.owl.ttl", guide: VARIANT_B });
  });

  it("unknown API routes are 404", async () => {
    expect((await http(server.port, "/api/nope")).status).toBe(404);
  });
});
