// Repo-wide ESLint config for js-ts (ADR-1019). Thresholds come from docs/architecture/metrics/README.md
// (CC: warn above 10, fail above 15); changing them needs an ADR.
import js from "@eslint/js";
import security from "eslint-plugin-security";
import globals from "globals";
import tseslint from "typescript-eslint";
import { builtinRules } from "eslint/use-at-your-own-risk";

// ESLint gives one severity per rule, so the built-in `complexity` rule is registered a second
// time under another name: `complexity` fails above 15, `local/complexity-warn` warns above 10.
const local = { rules: { "complexity-warn": builtinRules.get("complexity") } };

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "docs/**",
      "data/**",
      ".claude/**", // template reference files to copy from, not project code (ADR-0021)
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  security.configs.recommended,
  {
    plugins: { local },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      complexity: ["error", 15],
      "local/complexity-warn": ["warn", 10],
      "max-depth": ["error", 4],
      "max-params": ["error", 5],
      "max-lines-per-function": ["warn", { max: 80, skipBlankLines: true, skipComments: true }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // TypeScript types the keys of arrays and records, so detect-object-injection would flag every
    // typed index (noise that hides real warnings); it stays on for plain JavaScript (ADR-1019).
    files: ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"],
    rules: { "security/detect-object-injection": "off" },
  },
  {
    // CommonJS files (configs, tooling) load their dependencies with require().
    files: ["**/*.cjs"],
    languageOptions: { sourceType: "commonjs" },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    // Repo tooling reads the files it is pointed at and builds regexes from components.json;
    // dynamic paths and patterns from the repo's own config are its job, not a risk.
    files: ["tools/**", ".dependency-cruiser.cjs"],
    rules: { "security/detect-non-literal-fs-filename": "off", "security/detect-non-literal-regexp": "off" },
  },
  {
    // ontology-diagram-editor server: every request path goes through the realpath Sandbox
    // (src/server/sandbox.ts, tested in test/unit/server/sandbox.test.ts), which is the control
    // this rule asks for; flagging each fs call after it would only hide new findings.
    files: ["apps/ontology-diagram-editor/src/server/**"],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  {
    // domain-ai-expert server (plan 0008): every path from a request goes through the realpath
    // Sandbox (src/server/sandbox.ts, tested in test/unit/server/loopback.test.ts); the start folder
    // and UI folder come from the operator's command line and environment, never from a request.
    files: ["apps/domain-ai-expert/src/server/**"],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  {
    // domain-ai-expert golden evaluation (plan 0008, T25): reads the app's own golden set and fixture
    // and writes recordings to the folder the operator names with --record; no path from a request.
    files: ["apps/domain-ai-expert/src/eval/main.ts"],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  {
    // ontology-diagram-editor design-guide loader (plan 0007, ADR-0010): reads the one guide file
    // the operator names at start-up (DIAGRAM_EDITOR_GUIDE_FILE or the shipped default), never a
    // path from a request.
    files: ["apps/ontology-diagram-editor/src/guide/load.ts"],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  {
    // Tests: long describe() blocks and fixed test paths are normal there.
    files: ["**/test/**", "**/*.test.*", "**/*.spec.*"],
    rules: {
      "max-lines-per-function": "off",
      "security/detect-non-literal-fs-filename": "off",
    },
  },
);
