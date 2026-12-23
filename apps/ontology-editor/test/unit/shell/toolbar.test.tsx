// @vitest-environment jsdom
// Spec 0031 AC-1: the order and names of the toolbar's first buttons.
import { cleanup } from "@testing-library/preact";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FakeServer, seedLevel, startApp } from "./support.tsx";

beforeEach(() => {
  window.location.hash = "";
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

it("Save is beside Open…, and Layout Nodes 0 comes before Layout Nodes", async () => {
  const server = new FakeServer();
  await seedLevel(server);
  const { container } = await startApp(server, () => true);
  const names = [...container.querySelectorAll(".toolbar button")].map((button) => button.textContent.trim());
  expect(names.slice(0, 4)).toEqual(["Open…", "Save", "Layout Nodes 0", "Layout Nodes"]);
  expect(names.filter((name) => name === "Save")).toHaveLength(1);
  expect(names).not.toContain("Auto-layout");
});
