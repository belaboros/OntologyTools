import { spawn } from "node:child_process";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { parseCli, startUrl } from "../../../src/server/index.ts";
import { http, removeRoot, tempRoot } from "../../support/server.ts";

const MAIN = new URL("../../../src/server/main.ts", import.meta.url).pathname;

describe("parseCli (FR-1, FR-2)", () => {
  const root = tempRoot({ "a.owl.ttl": "", "sub/b.owl.ttl": "" });
  afterAll(() => removeRoot(root));

  it("defaults: root = INIT_CWD, port 5178, open the browser", () => {
    expect(parseCli([], { INIT_CWD: root }, "/elsewhere")).toEqual({ ok: true, root, port: 5178, openBrowser: true });
  });

  it("falls back to the process cwd without INIT_CWD", () => {
    expect(parseCli([], {}, root)).toMatchObject({ ok: true, root });
  });

  it("a file argument is resolved from where the command started and must lie inside the root", () => {
    expect(parseCli(["sub/b.owl.ttl"], { INIT_CWD: root }, "/x")).toMatchObject({ ok: true, file: "sub/b.owl.ttl" });
    expect(parseCli([join(root, "a.owl.ttl"), "--root", root], {}, "/x")).toMatchObject({ ok: true, file: "a.owl.ttl" });
    expect(parseCli(["../outside.ttl"], { INIT_CWD: root }, "/x")).toMatchObject({ ok: false, error: expect.stringMatching(/inside/) });
  });

  it("--root picks the start folder", () => {
    expect(parseCli(["--root", "sub"], { INIT_CWD: root }, "/x")).toMatchObject({ ok: true, root: join(root, "sub") });
    expect(parseCli(["--root"], {}, root)).toMatchObject({ ok: false });
    expect(parseCli(["--root", join(root, "missing")], {}, root)).toMatchObject({ ok: false, error: expect.stringMatching(/folder/) });
  });

  it("reads ONTOLOGY_EDITOR_PORT and ONTOLOGY_EDITOR_OPEN_BROWSER", () => {
    expect(parseCli([], { INIT_CWD: root, ONTOLOGY_EDITOR_PORT: "0", ONTOLOGY_EDITOR_OPEN_BROWSER: "false" }, root)).toMatchObject({ port: 0, openBrowser: false });
    expect(parseCli([], { INIT_CWD: root, ONTOLOGY_EDITOR_PORT: "abc" }, root)).toMatchObject({ ok: false, error: expect.stringMatching(/ONTOLOGY_EDITOR_PORT/) });
    expect(parseCli([], { INIT_CWD: root, ONTOLOGY_EDITOR_OPEN_BROWSER: "maybe" }, root)).toMatchObject({ ok: false });
  });

  it("rejects unknown options and a second file", () => {
    expect(parseCli(["--nope"], {}, root)).toMatchObject({ ok: false });
    expect(parseCli(["a.owl.ttl", "sub/b.owl.ttl"], {}, root)).toMatchObject({ ok: false });
  });

  it("the start URL carries the file", () => {
    expect(startUrl("http://127.0.0.1:5178/", "sub/b c.owl.ttl")).toBe("http://127.0.0.1:5178/#file=sub%2Fb%20c.owl.ttl");
    expect(startUrl("http://127.0.0.1:5178/", undefined)).toBe("http://127.0.0.1:5178/");
  });
});

describe("main (FR-1)", () => {
  it("prints the URL and serves on it", async () => {
    const root = tempRoot({ "a.owl.ttl": "@prefix : <http://x#> .\n" });
    const child = spawn(process.execPath, [MAIN, "a.owl.ttl"], {
      cwd: root,
      env: { ...process.env, INIT_CWD: root, ONTOLOGY_EDITOR_PORT: "0", ONTOLOGY_EDITOR_OPEN_BROWSER: "false" },
    });
    try {
      const line = await new Promise<string>((resolve, reject) => {
        let out = "";
        child.stdout.on("data", (chunk: Buffer) => {
          out += chunk.toString();
          const match = /ontology-editor: (http:\/\/127\.0\.0\.1:\d+\/\S*)/.exec(out);
          if (match) resolve(match[1]!);
        });
        child.on("exit", (code) => reject(new Error(`exited with ${code}: ${out}`)));
      });
      expect(line).toMatch(/#file=a\.owl\.ttl$/);
      const port = Number(/:(\d+)\//.exec(line)![1]);
      const reply = await http(port, "/api/session");
      expect(JSON.parse(reply.body)).toMatchObject({ initialFile: "a.owl.ttl" });
    } finally {
      child.kill();
      removeRoot(root);
    }
  });

  it("exits with a clear message when the port is taken", async () => {
    const root = tempRoot();
    const first = spawn(process.execPath, [MAIN], { env: { ...process.env, INIT_CWD: root, ONTOLOGY_EDITOR_PORT: "0", ONTOLOGY_EDITOR_OPEN_BROWSER: "false" } });
    try {
      const port = await new Promise<string>((resolve) => first.stdout.on("data", (c: Buffer) => { const m = /:(\d+)\//.exec(c.toString()); if (m) resolve(m[1]!); }));
      const second = spawn(process.execPath, [MAIN], { env: { ...process.env, INIT_CWD: root, ONTOLOGY_EDITOR_PORT: port, ONTOLOGY_EDITOR_OPEN_BROWSER: "false" } });
      let err = "";
      second.stderr.on("data", (c: Buffer) => (err += c.toString()));
      const code = await new Promise<number | null>((resolve) => second.on("exit", resolve));
      expect(code).not.toBe(0);
      expect(err).toContain(`port ${port} is already in use`);
    } finally {
      first.kill();
      removeRoot(root);
    }
  });
});
