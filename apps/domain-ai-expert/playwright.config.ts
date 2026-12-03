import { defineConfig, devices } from "@playwright/test";

// `npm run e2e` builds the UI, then runs Chromium against the real server with the replay model client
// (plan 0008, T23): no API key, no network. Three servers over the test fixtures: one started without a
// file (the picker), one started with acme-v2.owl.ttl (opens the chat at once), and one like it whose
// single looping recording answers every question in Markdown, for the layout and options tests (plan 0009).
export const PICKER_PORT = 5189;
export const FILE_PORT = 5190;
export const LAYOUT_PORT = 5191;

const env = (port: number, replayDir = "test/fixtures/recordings/e2e") => ({
  INIT_CWD: import.meta.dirname,
  NODE_ENV: "test",
  DOMAIN_EXPERT_REPLAY_DIR: replayDir,
  DOMAIN_EXPERT_PORT: String(port),
  DOMAIN_EXPERT_OPEN_BROWSER: "false",
  LOG_LEVEL: "warn",
});

export default defineConfig({
  testDir: "test/e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    { command: "node src/server/main.ts --root test/fixtures", url: `http://127.0.0.1:${PICKER_PORT}/api/files`, env: env(PICKER_PORT), reuseExistingServer: false },
    { command: "node src/server/main.ts test/fixtures/acme-v2.owl.ttl --root test/fixtures", url: `http://127.0.0.1:${FILE_PORT}/api/files`, env: env(FILE_PORT), reuseExistingServer: false },
    { command: "node src/server/main.ts test/fixtures/acme-v2.owl.ttl --root test/fixtures", url: `http://127.0.0.1:${LAYOUT_PORT}/api/files`, env: env(LAYOUT_PORT, "test/fixtures/recordings/e2e-layout"), reuseExistingServer: false },
  ],
});
