// Spec 0007 FR-8, AC-1, AC-9 (unit part): loading a guide file into a checked guide or into errors
// that name the file, the key and the reason.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { parse, stringify } from "yaml";
import { loadGuide, parseGuide } from "../../../src/guide/load.ts";
import { minimalGuide } from "./helpers.ts";

const dir = mkdtempSync(path.join(tmpdir(), "ode-guide-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function fileWith(name: string, text: string): string {
  const file = path.join(dir, name);
  writeFileSync(file, text);
  return file;
}

describe("parseGuide", () => {
  it("returns the checked guide", () => {
    const result = parseGuide(stringify(minimalGuide()), "g.yaml");
    expect(result.ok && result.guide.shapes.class.fill).toBe("#eef0f3");
  });

  it("reports a missing key as `missing`", () => {
    const g = minimalGuide() as { shapes: { class: Record<string, unknown> } };
    delete g.shapes.class["fill"];
    expect(parseGuide(stringify(g), "g.yaml")).toEqual({ ok: false, errors: [{ file: "g.yaml", key: "shapes.class.fill", reason: "missing" }] });
  });

  it("reports an unknown key with its full path", () => {
    const g = minimalGuide() as { shapes: { class: Record<string, unknown> } };
    g.shapes.class["fil"] = "#fff";
    expect(parseGuide(stringify(g), "g.yaml")).toEqual({ ok: false, errors: [{ file: "g.yaml", key: "shapes.class.fil", reason: 'unknown key "fil"' }] });
  });

  it("reports a bad colour and a negative width", () => {
    const g = minimalGuide() as { shapes: { class: { fill: string } }; lines: { width: number } };
    g.shapes.class.fill = "teal";
    g.lines.width = -2;
    expect(parseGuide(stringify(g), "g.yaml")).toEqual({
      ok: false,
      errors: [
        { file: "g.yaml", key: "shapes.class.fill", reason: '"teal" is not a colour (#rgb or #rrggbb)' },
        { file: "g.yaml", key: "lines.width", reason: "must be > 0" },
      ],
    });
  });

  it("reports a YAML syntax error with line and column", () => {
    const result = parseGuide("version: 1\nshapes: [\n", "g.yaml");
    expect(result.ok).toBe(false);
    const error = !result.ok ? result.errors[0]! : undefined;
    expect(error?.file).toBe("g.yaml");
    expect(error?.key).toBe("(yaml)");
    expect(error?.reason).toMatch(/ at line \d+, column \d+$/);
  });

  it("reports a document that is not a mapping at the top", () => {
    expect(parseGuide("- 1\n", "g.yaml")).toEqual({ ok: false, errors: [{ file: "g.yaml", key: "(root)", reason: "must be a mapping" }] });
  });
});

describe("loadGuide", () => {
  it("reads and checks a file", () => {
    const file = fileWith("ok.yaml", stringify(minimalGuide()));
    expect(loadGuide(file).ok).toBe(true);
  });

  it("reports a missing file", () => {
    const file = path.join(dir, "nope.yaml");
    expect(loadGuide(file)).toEqual({ ok: false, errors: [{ file, key: "(file)", reason: "not found" }] });
  });
});

describe("shipped and test guides", () => {
  const appDir = path.resolve(import.meta.dirname, "../../..");
  const guideFile = (rel: string) => path.join(appDir, rel);

  it("variant-b.yaml passes the schema and returns its values", () => {
    const file = guideFile("design-guides/variant-b.yaml");
    const raw = parse(readFileSync(file, "utf8")) as {
      shapes: { class: { fill: string }; individual: { outline: unknown } };
      spacing: { grid: number };
    };
    const result = loadGuide(file);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    expect(result.guide.name).toBe("variant-b");
    expect(result.guide.shapes.class.fill).toBe(raw.shapes.class.fill);
    expect(result.guide.shapes.individual.outline).toEqual(raw.shapes.individual.outline);
    expect(result.guide.spacing.grid).toBe(raw.spacing.grid);
    expect(result.guide.shapes.class.fill).toBe("#eef0f3");
  });

  it("test guide wide.yaml passes the schema", () => {
    expect(loadGuide(guideFile("test/fixtures/guides/wide.yaml")).ok).toBe(true);
  });

  it("spec 0025 AC-6: a guide that still has lineShape is refused", () => {
    const file = path.join(dir, "line-shape.yaml");
    writeFileSync(file, readFileSync(guideFile("design-guides/variant-b.yaml"), "utf8").replace("\nlines:\n", "\nlines:\n  lineShape: orthogonal\n"));
    expect(loadGuide(file)).toEqual({ ok: false, errors: [{ file, key: "lines.lineShape", reason: 'unknown key "lineShape"' }] });
  });

  it("missing-key.yaml and bad-colour.yaml fail with the key and the reason", () => {
    const missing = guideFile("test/fixtures/guides/missing-key.yaml");
    const bad = guideFile("test/fixtures/guides/bad-colour.yaml");
    expect(loadGuide(missing)).toEqual({ ok: false, errors: [{ file: missing, key: "shapes.class.fill", reason: "missing" }] });
    expect(loadGuide(bad)).toEqual({
      ok: false,
      errors: [{ file: bad, key: "shapes.individual.fill", reason: '"teal" is not a colour (#rgb or #rrggbb)' }],
    });
  });
});
