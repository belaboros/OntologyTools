// Review T27 (spec 0001 FR-19): on macOS a file-system event can be lost right after a watcher
// starts. A change made just after subscribing must still be reported, so the server re-checks the
// file once after the watcher has started. Here the watcher never fires, to model the lost event.
import { EventEmitter } from "node:events";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { RunningServer } from "../../../src/server/index.ts";
import { q, removeRoot, serve, subscribe, tempRoot } from "../../support/server.ts";

vi.mock("node:fs", async (original) => {
  const fs = await original<typeof import("node:fs")>();
  const silent = () => Object.assign(new EventEmitter(), { close: () => undefined, ref: () => undefined, unref: () => undefined });
  return { ...fs, default: { ...fs, watch: silent }, watch: silent };
});

describe("watch startup (review T27)", () => {
  let root: string;
  let server: RunningServer;
  beforeAll(async () => {
    root = tempRoot({ "x.owl.ttl": "one\n" });
    server = await serve(root);
  });
  afterAll(async () => {
    await server.close();
    removeRoot(root);
  });

  it("a change right after subscribing is reported even if the file-system event is lost", async () => {
    const stream = await subscribe(server.port, `/api/watch?path=${q("x.owl.ttl")}`);
    writeFileSync(join(root, "x.owl.ttl"), "two, longer\n");
    const event = await Promise.race([stream.next(), new Promise((done) => setTimeout(() => done("timeout"), 3000))]);
    stream.close();
    expect(event).toBe("changed");
  });
});
