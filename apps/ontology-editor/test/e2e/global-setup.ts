// Builds the UI once before the end-to-end tests, so the server serves the current code.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export default function globalSetup(): void {
  const appDir = fileURLToPath(new URL("../..", import.meta.url));
  execFileSync("npx", ["vite", "build", "--logLevel", "error"], { cwd: appDir, stdio: "inherit" });
}
