// Vitest setup file (spec 0012 FR-7). Preact runs effects and their cleanups from a timer
// (hooks "afterPaint": a frame or at most ~35 ms). If that timer fires after jsdom has removed
// `window`, it throws "window is not defined" outside any test. In jsdom test files only, wait once
// at the end so pending timers run while `window` still exists. Node-only test files don't wait.
import { afterAll } from "vitest";

const SETTLE_MS = 50;

afterAll(async () => {
  if (!("window" in globalThis)) return;
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
});
