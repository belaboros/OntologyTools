import { defineConfig, devices } from "@playwright/test";

// `npm run e2e` runs Chromium; `npm run e2e -- --project=all` adds WebKit (Safari's engine), because
// the "all" project depends on both browser projects and has no tests of its own. Firefox is not a
// target (spec 0001 NFR platform, idea Q22).
export default defineConfig({
  testDir: "test/e2e",
  globalSetup: "./test/e2e/global-setup.ts",
  timeout: 30_000,
  fullyParallel: false,
  reporter: [["list"]],
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "all", testMatch: /^$/, dependencies: ["chromium", "webkit"] },
  ],
});
