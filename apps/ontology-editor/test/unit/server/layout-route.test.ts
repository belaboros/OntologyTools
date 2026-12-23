import { createHash } from "node:crypto";
import { chmodSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RunningServer } from "../../../src/server/index.ts";
import { http, q, removeRoot, serve, tempRoot } from "../../support/server.ts";

const TTL = "@prefix : <http://x#> .\n:A a <http://www.w3.org/2002/07/owl#Class> .\n";
const sha = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const LAYOUT = '{\n  "edges": {},\n  "format": "ontology-diagram-editor/layout",\n  "nodes": {},\n  "version": 1\n}\n';

describe("layout routes (FR-15, FR-16; spec 0002 FR-7)", () => {
  let root: string;
  let server: RunningServer;

  beforeAll(async () => {
    root = tempRoot({ "sub/x.owl.ttl": TTL, "ro/y.owl.ttl": TTL, "legacy/z.owl.ttl": TTL, "legacy/z.owl.layout.json": LAYOUT, "rofile/w.owl.ttl": TTL, "rofile/w.owl.ttl.L2.json": LAYOUT });
    server = await serve(root);
  });
  afterAll(async () => {
    chmodSync(join(root, "ro"), 0o755);
    chmodSync(join(root, "rofile/w.owl.ttl.L2.json"), 0o644);
    await server.close();
    removeRoot(root);
  });

  it("GET is 404 while there is no layout file", async () => {
    expect((await http(server.port, `/api/layout?path=${q("sub/x.owl.ttl")}&level=1`)).status).toBe(404);
  });

  it("PUT writes <name>.owl.ttl.L1.json next to the .ttl, which stays byte-for-byte unchanged", async () => {
    const before = sha(join(root, "sub/x.owl.ttl"));
    const reply = await http(server.port, `/api/layout?path=${q("sub/x.owl.ttl")}&level=1`, { method: "PUT", body: LAYOUT });
    expect(reply.status).toBe(200);
    expect(JSON.parse(reply.body)).toEqual({ ok: true });
    expect(readFileSync(join(root, "sub/x.owl.ttl.L1.json"), "utf8")).toBe(LAYOUT);
    expect(sha(join(root, "sub/x.owl.ttl"))).toBe(before);
    const got = await http(server.port, `/api/layout?path=${q("sub/x.owl.ttl")}&level=1`);
    expect(JSON.parse(got.body)).toEqual({ text: LAYOUT });
  });

  it("refuses a body that is not a JSON object", async () => {
    for (const body of ["nope", "[1]", '"text"']) {
      expect((await http(server.port, `/api/layout?path=${q("sub/x.owl.ttl")}&level=1`, { method: "PUT", body })).status, body).toBe(400);
    }
  });

  it("refuses paths outside the root and non-.ttl paths; the client never names the write path", async () => {
    expect((await http(server.port, `/api/layout?path=${q("../evil.ttl")}&level=1`, { method: "PUT", body: LAYOUT })).status).toBe(403);
    expect((await http(server.port, `/api/layout?path=${q("sub/x.owl.layout.json")}&level=1`, { method: "PUT", body: LAYOUT })).status).toBe(400);
    expect(existsSync(join(root, "..", "evil.ttl.L1.json"))).toBe(false);
  });

  it("a folder that is not writable gives an error the UI can show", async () => {
    chmodSync(join(root, "ro"), 0o555);
    const reply = await http(server.port, `/api/layout?path=${q("ro/y.owl.ttl")}&level=2`, { method: "PUT", body: LAYOUT });
    expect(reply.status).toBe(403);
    expect(JSON.parse(reply.body).error).toMatch(/not writable|permission/i);
  });

  it("level param → .owl.ttl.L<n>.json; each level is its own file", async () => {
    for (const level of [2, 3, 4]) {
      const body = LAYOUT.replace('"nodes": {}', `"nodes": {}, "level": ${level}`);
      expect((await http(server.port, `/api/layout?path=${q("sub/x.owl.ttl")}&level=${level}`, { method: "PUT", body })).status).toBe(200);
      expect(readFileSync(join(root, `sub/x.owl.ttl.L${level}.json`), "utf8")).toBe(body);
    }
    expect(JSON.parse((await http(server.port, `/api/layout?path=${q("sub/x.owl.ttl")}&level=3`)).body).text).toContain('"level": 3');
  });

  it("400 without a level or with an invalid one", async () => {
    for (const level of ["", "&level=", "&level=0", "&level=5", "&level=x", "&level=1.5", "&level=01"]) {
      const url = `/api/layout?path=${q("sub/x.owl.ttl")}${level}`;
      expect((await http(server.port, url)).status, `GET ${level}`).toBe(400);
      expect((await http(server.port, url, { method: "PUT", body: LAYOUT })).status, `PUT ${level}`).toBe(400);
    }
  });

  it("no route reaches .layout.json: a legacy file is never read or overwritten", async () => {
    const before = sha(join(root, "legacy/z.owl.layout.json"));
    for (const level of [1, 2, 3, 4]) expect((await http(server.port, `/api/layout?path=${q("legacy/z.owl.ttl")}&level=${level}`)).status).toBe(404);
    expect((await http(server.port, `/api/layout?path=${q("legacy/z.owl.ttl")}&level=1`, { method: "PUT", body: LAYOUT })).status).toBe(200);
    expect(sha(join(root, "legacy/z.owl.layout.json"))).toBe(before);
  });

  it("a read-only level file is not overwritten; other levels still save (spec 0002 AC-22)", async () => {
    chmodSync(join(root, "rofile/w.owl.ttl.L2.json"), 0o444);
    const body = LAYOUT.replace('"nodes": {}', '"nodes": {}, "changed": 1');
    const reply = await http(server.port, `/api/layout?path=${q("rofile/w.owl.ttl")}&level=2`, { method: "PUT", body });
    expect(reply.status).toBe(403);
    expect(JSON.parse(reply.body).error).toMatch(/read-only/i);
    expect(readFileSync(join(root, "rofile/w.owl.ttl.L2.json"), "utf8")).toBe(LAYOUT);
    expect((await http(server.port, `/api/layout?path=${q("rofile/w.owl.ttl")}&level=1`, { method: "PUT", body })).status).toBe(200);
  });
});
