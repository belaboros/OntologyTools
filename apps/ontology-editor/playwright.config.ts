import { defineConfig, devices } from "@playwright/test";

// `npm run e2e` runs Chromium; `npm run e2e -- --project=all` adds WebKit (Safari's engine), because
// the "all" project depends on both browser projects and has no tests of its own. Firefox is not a
// target (spec 0001 NFR platform, idea Q22).
// The app reads Cmd or Ctrl from the browser's user agent, and Playwright presses "ControlOrMeta" by the
// machine it runs on. The device presets name a fixed system (Chrome on Windows, Safari on a Mac), so the
// user agent has to name the system of this machine: a Mac, or else one with Ctrl.
const SYSTEM = process.platform === "darwin" ? "Macintosh; Intel Mac OS X 10_15_7" : "Windows NT 10.0; Win64; x64";
const onThisSystem = (name: "Desktop Chrome" | "Desktop Safari") => {
  const device = devices[name];
  return { ...device, userAgent: device.userAgent.replace(/\([^)]*\)/, `(${SYSTEM})`) };
};

export default defineConfig({
  testDir: "test/e2e",
  globalSetup: "./test/e2e/global-setup.ts",
  timeout: 30_000,
  fullyParallel: false,
  reporter: [["list"]],
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: onThisSystem("Desktop Chrome") },
    { name: "webkit", use: onThisSystem("Desktop Safari") },
    { name: "all", testMatch: /^$/, dependencies: ["chromium", "webkit"] },
  ],
});
