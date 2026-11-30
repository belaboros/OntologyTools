import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RunningServer } from "../../../src/server/index.ts";
import { http, q, removeRoot, serve, tempRoot } from "../../support/server.ts";

describe("sandbox (FR-2, NFR security)", () => {
  let root: string;
  let outside: string;
  let server: RunningServer;

  beforeAll(async () => {
    root = tempRoot({
      "b.owl.ttl": "@prefix : <http://b#> .\n",
      "a.ttl": "@prefix : <http://a#> .\n",
      "notes.txt": "not turtle",
      ".hidden.ttl": "hidden",
      "sub/c.owl.ttl": "@prefix : <http://c#> .\n",
    });
    mkdirSync(join(root, ".git"));
    outside = tempRoot({ "secret.ttl": "secret" });
    symlinkSync(join(outside, "secret.ttl"), join(root, "link.ttl"));
    symlinkSync(outside, join(root, "linkdir"));
    server = await serve(root);
  });
  afterAll(async () => {
    await server.close();
    removeRoot(root);
    removeRoot(outside);
  });

  it("lists folders and *.ttl files, sorted, hidden entries skipped", async () => {
    const reply = await http(server.port, "/api/list?dir=");
    expect(reply.status).toBe(200);
    expect(JSON.parse(reply.body)).toEqual({
      dir: "",
      entries: [
        { name: "sub", kind: "dir" },
        { name: "a.ttl", kind: "ttl" },
        { name: "b.owl.ttl", kind: "ttl" },
      ],
    });
    expect(JSON.parse((await http(server.port, "/api/list?dir=sub")).body).entries).toEqual([{ name: "c.owl.ttl", kind: "ttl" }]);
  });

  it("reads a .ttl file with its text and mtime", async () => {
    const body = JSON.parse((await http(server.port, `/api/file?path=${q("sub/c.owl.ttl")}`)).body);
    expect(body).toMatchObject({ path: "sub/c.owl.ttl", text: "@prefix : <http://c#> .\n" });
    expect(body.mtimeMs).toBeGreaterThan(0);
  });

  it("a missing file is 404, a non-.ttl file is refused", async () => {
    expect((await http(server.port, `/api/file?path=${q("nope.ttl")}`)).status).toBe(404);
    expect((await http(server.port, `/api/file?path=${q("notes.txt")}`)).status).toBe(400);
  });

  it("refuses ../, absolute paths and symlinks leaving the root", async () => {
    for (const path of ["../x.ttl", "sub/../../x.ttl", join(outside, "secret.ttl"), "link.ttl", "linkdir/secret.ttl"]) {
      const reply = await http(server.port, `/api/file?path=${q(path)}`);
      expect(reply.status, path).toBe(403);
      expect(reply.body).not.toContain("secret");
    }
    expect((await http(server.port, `/api/list?dir=${q("..")}`)).status).toBe(403);
    expect((await http(server.port, `/api/list?dir=${q("linkdir")}`)).status).toBe(403);
  });

  it("static files cannot leave the UI folder", async () => {
    writeFileSync(join(root, "top.txt"), "top");
    expect((await http(server.port, "/../top.txt")).status).toBeGreaterThanOrEqual(400);
    expect((await http(server.port, "/%2e%2e/top.txt")).status).toBeGreaterThanOrEqual(400);
  });
});
