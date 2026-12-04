import { defineConfig } from "vitest/config";

// UI build -> dist/ui (served by src/server). Unit tests run in Node; UI tests opt into jsdom
// with a `// @vitest-environment jsdom` comment at the top of the test file.
export default defineConfig({
  root: "src/ui",
  base: "./",
  publicDir: false,
  build: {
    outDir: "../../dist/ui",
    emptyOutDir: true,
  },
  oxc: {
    jsx: { runtime: "automatic", importSource: "preact" },
  },
  test: {
    root: ".",
    include: ["test/unit/**/*.test.ts", "test/unit/**/*.test.tsx"],
    passWithNoTests: true,
    setupFiles: ["test/support/settle-effects.ts"], // spec 0012 FR-7
  },
});
