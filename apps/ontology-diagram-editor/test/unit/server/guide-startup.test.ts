// Spec 0007 FR-8, AC-9: a bad design guide stops the start with exit code 78 and a message that names
// the file, the key and the reason. Also: the guide reaches the browser with the session (FR-1).
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SessionInfo } from "../../../src/api/index.ts";
import type { RunningServer } from "../../../src/server/index.ts";
import { guidePath } from "../../../src/server/index.ts";
import { VARIANT_B } from "../../support/guide.ts";
import { http, removeRoot, serve, tempRoot } from "../../support/server.ts";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const fixture = (name: string) => path.join(appDir, "test/fixtures/guides", name);

function start(guideFile: string) {
  return spawnSync(process.execPath, ["src/server/main.ts"], {
    cwd: appDir,
    env: { ...process.env, DIAGRAM_EDITOR_GUIDE_FILE: guideFile, DIAGRAM_EDITOR_PORT: "0", DIAGRAM_EDITOR_OPEN_BROWSER: "false", INIT_CWD: "" },
    encoding: "utf8",
    timeout: 20_000,
  });
}

describe("guide at start-up (AC-9)", () => {
  it("a guide with a missing key stops the start: exit 78, file, key and reason", () => {
    const file = fixture("missing-key.yaml");
    const run = start(file);
    expect(run.status).toBe(78);
    expect(run.stderr).toContain(`ontology-diagram-editor: ${file}: shapes.class.fill: missing`);
  });

  it("a guide with a bad colour stops the start: exit 78, file, key and reason", () => {
    const file = fixture("bad-colour.yaml");
    const run = start(file);
    expect(run.status).toBe(78);
    expect(run.stderr).toContain(`ontology-diagram-editor: ${file}: shapes.individual.fill: "teal" is not a colour (#rgb or #rrggbb)`);
  });

  it("spec 0025 AC-6: a guide with a line shape stops the start: exit 78, file and key", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "guide-"));
    try {
      const file = path.join(folder, "old.yaml");
      const shipped = readFileSync(path.join(appDir, "design-guides/variant-b.yaml"), "utf8");
      writeFileSync(file, shipped.replace(/^lines:$/m, "lines:\n  lineShape: orthogonal"));
      const run = start(file);
      expect(run.status).toBe(78);
      expect(run.stderr).toContain(`${file}: lines`);
      expect(run.stderr).toContain("lineShape");
    } finally {
      rmSync(folder, { recursive: true });
    }
  });

  it("a guide file that does not exist stops the start", () => {
    const file = fixture("nope.yaml");
    const run = start(file);
    expect(run.status).toBe(78);
    expect(run.stderr).toContain(`${file}: (file): not found`);
  });
});

describe("guidePath", () => {
  it("is the shipped variant-b without DIAGRAM_EDITOR_GUIDE_FILE, else that file relative to the start folder", () => {
    expect(guidePath({}, "/work", "/app/design-guides/variant-b.yaml")).toBe("/app/design-guides/variant-b.yaml");
    expect(guidePath({ DIAGRAM_EDITOR_GUIDE_FILE: " " }, "/work", "/shipped.yaml")).toBe("/shipped.yaml");
    expect(guidePath({ DIAGRAM_EDITOR_GUIDE_FILE: "g/my.yaml" }, "/work", "/shipped.yaml")).toBe("/work/g/my.yaml");
    expect(guidePath({ DIAGRAM_EDITOR_GUIDE_FILE: "/abs/my.yaml", INIT_CWD: "/init" }, "/work", "/shipped.yaml")).toBe("/abs/my.yaml");
    expect(guidePath({ DIAGRAM_EDITOR_GUIDE_FILE: "my.yaml", INIT_CWD: "/init" }, "/work", "/shipped.yaml")).toBe("/init/my.yaml");
  });
});

describe("GET /api/session (FR-1)", () => {
  let root: string;
  let server: RunningServer;
  beforeAll(async () => {
    root = tempRoot({});
    server = await serve(root);
  });
  afterAll(async () => {
    await server.close();
    removeRoot(root);
  });

  it("returns the design guide", async () => {
    const reply = await http(server.port, "/api/session");
    const info = JSON.parse(reply.body) as SessionInfo;
    expect(info.guide).toEqual(VARIANT_B);
  });
});
