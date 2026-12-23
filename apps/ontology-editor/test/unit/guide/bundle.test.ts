// Plan 0007 risk "bundle size", ADR-1010: the browser never loads `yaml` or `zod`. Builds the UI
// into a temporary folder and searches the output for code of either package.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { build } from "vite";

const appDir = path.resolve(import.meta.dirname, "../../..");
const outDir = mkdtempSync(path.join(tmpdir(), "ode-bundle-"));

afterAll(() => rmSync(outDir, { recursive: true, force: true }));

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
}

describe("UI bundle", () => {
  it("contains neither zod nor yaml", { timeout: 120_000 }, async () => {
    await build({
      configFile: path.join(appDir, "vite.config.ts"),
      root: path.join(appDir, "src/ui"),
      logLevel: "silent",
      build: { outDir, emptyOutDir: true },
    });
    const code = filesUnder(outDir)
      .filter((f) => f.endsWith(".js"))
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    expect(code.length).toBeGreaterThan(0);
    // Distinctive strings from each package's runtime.
    expect(code).not.toContain("ZodError");
    expect(code).not.toContain("Unrecognized key");
    expect(code).not.toContain("YAMLParseError");
  });
});
