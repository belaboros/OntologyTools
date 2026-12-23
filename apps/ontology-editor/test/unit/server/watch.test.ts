import { renameSync, unlinkSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RunningServer } from "../../../src/server/index.ts";
import { q, removeRoot, serve, subscribe, tempRoot } from "../../support/server.ts";

const settle = () => new Promise((done) => setTimeout(done, 300));

describe("watch (FR-19)", () => {
  let root: string;
  let server: RunningServer;

  beforeAll(async () => {
    root = tempRoot({ "x.owl.ttl": "one\n", "other.ttl": "x\n" });
    server = await serve(root);
  });
  afterAll(async () => {
    await server.close();
    removeRoot(root);
  });

  it("write and rename-replace both emit `changed`; deletion emits `deleted`", async () => {
    const stream = await subscribe(server.port, `/api/watch?path=${q("x.owl.ttl")}`);
    await settle();
    writeFileSync(join(root, "x.owl.ttl"), "two\n");
    expect(await stream.next()).toBe("changed");
    await settle();
    writeFileSync(join(root, ".x.owl.ttl.swp"), "three\n");
    renameSync(join(root, ".x.owl.ttl.swp"), join(root, "x.owl.ttl"));
    expect(await stream.next()).toBe("changed");
    await settle();
    unlinkSync(join(root, "x.owl.ttl"));
    expect(await stream.next()).toBe("deleted");
    stream.close();
  });

  it("changes to other files in the folder emit nothing", async () => {
    writeFileSync(join(root, "y.owl.ttl"), "y\n");
    const stream = await subscribe(server.port, `/api/watch?path=${q("y.owl.ttl")}`);
    await settle();
    writeFileSync(join(root, "other.ttl"), "changed\n");
    const result = await Promise.race([stream.next(), new Promise((done) => setTimeout(() => done("none"), 600))]);
    expect(result).toBe("none");
    stream.close();
  });

  it("watching a path outside the root is refused", async () => {
    const status = await new Promise<number>((resolve) => {
      request({ host: "127.0.0.1", port: server.port, path: `/api/watch?path=${q("../z.ttl")}`, headers: { host: `127.0.0.1:${server.port}` } }, (res) => {
        resolve(res.statusCode ?? 0);
        res.resume();
      }).end();
    });
    expect(status).toBe(403);
  });
});
