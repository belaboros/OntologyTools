import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import { request } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ReplayModelClient } from "../../../src/model/index.ts";
import type { RunningServer } from "../../../src/server/index.ts";
import { start } from "../../support/server.ts";

let server: RunningServer;
beforeAll(async () => { server = await start(new ReplayModelClient({ responses: [] })); });
afterAll(async () => { await server.close(); });

function externalAddress(): string | undefined {
  for (const list of Object.values(networkInterfaces())) for (const a of list ?? []) if (a.family === "IPv4" && !a.internal) return a.address;
  return undefined;
}

describe("loopback only (FR-1, AC-1, NFR privacy)", () => {
  it("listens on 127.0.0.1", () => {
    expect(server.address).toBe("127.0.0.1");
  });

  it.skipIf(externalAddress() === undefined)("refuses a connection on a non-loopback interface", async () => {
    const outcome = await new Promise<string>((resolve) => {
      const socket = connect({ host: externalAddress()!, port: server.port, timeout: 2000 });
      socket.on("connect", () => { socket.destroy(); resolve("connected"); });
      socket.on("error", (e: NodeJS.ErrnoException) => resolve(e.code ?? "error"));
      socket.on("timeout", () => { socket.destroy(); resolve("timeout"); });
    });
    expect(outcome).not.toBe("connected");
  });

  it("answers a request with a foreign Host header with 403", async () => {
    const status = await new Promise<number>((resolve, reject) => {
      const req = request({ host: "127.0.0.1", port: server.port, path: "/api/files", headers: { host: "evil.example:80" } }, (res) => { res.resume(); resolve(res.statusCode ?? 0); });
      req.on("error", reject);
      req.end();
    });
    expect(status).toBe(403);
  });

  it("lists the .ttl files under the start folder for the picker", async () => {
    const res = await fetch(new URL("/api/files", server.url));
    const body = (await res.json()) as { files: string[] };
    expect(body.files).toEqual(expect.arrayContaining(["acme-v2.owl.ttl", "rules/scm-sco.ttl"]));
    expect(body.files.every((f) => f.endsWith(".ttl"))).toBe(true);
  });

  it("refuses a session path outside the start folder", async () => {
    const res = await fetch(new URL("/api/session", server.url), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "../../package.json" }) });
    expect(res.status).toBe(403);
  });
});
