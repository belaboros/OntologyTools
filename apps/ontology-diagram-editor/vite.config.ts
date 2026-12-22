import { configDefaults, defineConfig } from "vitest/config";
import { budget } from "./test/support/perf-budget.ts";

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
  worker: { format: "es" },
  test: {
    root: ".",
    include: ["test/unit/**/*.test.ts", "test/unit/**/*.test.tsx"],
    passWithNoTests: true,
    // `npm run test:changed` follows imports. Tests read these files by path, so a change runs them all.
    forceRerunTriggers: [...configDefaults.forceRerunTriggers, "**/test/fixtures/**", "**/design-guides/**", "**/ontology-diagram-editor/dev/**"],
    testTimeout: budget(5000), // vitest default, ×PERF_BUDGET_FACTOR in CI (ADR-1023)
    setupFiles: ["test/support/settle-effects.ts"], // as in domain-ai-expert (spec 0012 FR-7)
  },
});
