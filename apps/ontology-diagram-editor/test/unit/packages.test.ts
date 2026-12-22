// Spec 0025 AC-1 and AC-10: the canvas and the router come from npm, at one version, and the app has no second ones.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(import.meta.dirname, "../..");
const NAMES = ["@diagram-layout/diagram-editor", "@diagram-layout/edge-layouter"];

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8")) as Record<string, Record<string, unknown>>;
const sources = (dir: string) => readdirSync(join(APP, "src", dir), { recursive: true, encoding: "utf8" }).filter((name) => /\.tsx?$/.test(name)).map((name) => ({ name, text: readFileSync(join(APP, "src", dir, name), "utf8") }));

describe("the packages of DiagramLayout (AC-1)", () => {
  it("are wanted at one exact version", () => {
    const wanted = readJson(join(APP, "package.json")).dependencies!;
    const versions = NAMES.map((name) => wanted[name]);
    expect(versions[0]).toMatch(/^\d+\.\d+\.\d+$/);
    expect(versions[1]).toBe(versions[0]);
  });

  it("are locked at that version, once, from registry.npmjs.org", () => {
    const wanted = readJson(join(APP, "package.json")).dependencies!;
    const locked = readJson(join(APP, "../../package-lock.json")).packages as Record<string, { version: string; resolved: string }>;
    for (const name of NAMES) {
      const found = Object.entries(locked).filter(([path]) => path.endsWith(`node_modules/${name}`));
      expect(found.map(([, { version }]) => version), name).toEqual([wanted[name]]);
      expect(found[0]![1].resolved).toMatch(/^https:\/\/registry\.npmjs\.org\//);
    }
  });
});

describe("no second canvas or router in the app (AC-10)", () => {
  it("src/ui/diagram draws no SVG, handles no pointer moves and snaps nothing", () => {
    for (const { name, text } of sources("ui/diagram")) {
      expect(text, name).not.toMatch(/<(svg|g|rect|path|text|circle|line|marker)[\s>]/);
      expect(text, name).not.toMatch(/pointermove|onPointerMove|"wheel"|onWheel/);
      expect(text.replace(/^\s*(\/\/|\*|\/\*\*).*$/gm, ""), name).not.toMatch(/snap/i);
    }
  });

  it("only layout/routing.ts asks edge-layouter for routes", () => {
    const callers = sources(".").filter(({ text }) => /import \{(?! type)[^}]*\} from "@diagram-layout\/edge-layouter"/.test(text));
    expect(callers.map(({ name }) => name)).toEqual(["layout/routing.ts"]);
  });
});
