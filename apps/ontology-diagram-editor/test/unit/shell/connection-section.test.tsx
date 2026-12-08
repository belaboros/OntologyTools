// @vitest-environment jsdom
// Spec 0023 FR-9 (AC-9): "Reset connection points" in the details panel, alone and in the app.
import { cleanup, fireEvent, render, waitFor } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseLayout, serializeLayout } from "../../../src/codec/index.ts";
import { ConnectionSection } from "../../../src/ui/shell/ConnectionSection.tsx";
import { button, dragNode, FakeServer, NS, seedLevel, startApp } from "./support.tsx";

afterEach(cleanup);

const RESET = "Reset connection points";

describe("ConnectionSection", () => {
  it("the button resets the arrow", () => {
    const onReset = vi.fn();
    const { container } = render(<ConnectionSection panel={{ key: "AB", canReset: true }} onReset={onReset} />);
    expect(button(container, RESET).disabled).toBe(false);
    fireEvent.click(button(container, RESET));
    expect(onReset).toHaveBeenCalledExactlyOnceWith("AB");
  });

  it("is disabled without a placed end", () => {
    const { container } = render(<ConnectionSection panel={{ key: "AB", canReset: false }} onReset={vi.fn()} />);
    expect(button(container, RESET).disabled).toBe(true);
  });
});

describe("in the app", () => {
  const FILE = "acme-v2.owl.ttl.L1.json";

  function selectEdge(container: Element, key: string) {
    const edge = [...container.querySelectorAll("g.edge")].find((g) => g.getAttribute("data-key") === key)!;
    fireEvent.pointerDown(edge.querySelector("path")!, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(window, { clientX: 10, clientY: 10 });
  }

  it("is there for a selected arrow only; a reset disables it and can be undone", async () => {
    const server = new FakeServer();
    await seedLevel(server);
    const parsed = parseLayout(server.layouts.get(FILE)!);
    if (!parsed.ok) throw new Error("the seeded file is invalid");
    const [key, route] = Object.entries(parsed.layout.edges)[0]!;
    const edges = { ...parsed.layout.edges, [key]: { ...route, placed: { source: { side: "top" as const, at: 0.25 } } } };
    server.layouts.set(FILE, serializeLayout({ ...parsed.layout, edges }));
    const { container } = await startApp(server, () => true);
    expect(button(container, RESET)).toBeUndefined();
    selectEdge(container, key);
    await waitFor(() => expect(button(container, RESET)?.disabled).toBe(false));
    fireEvent.click(button(container, RESET));
    await waitFor(() => expect(button(container, RESET).disabled).toBe(true));
    fireEvent.click(button(container, "Undo"));
    await waitFor(() => expect(button(container, RESET).disabled).toBe(false));
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(button(container, RESET)).toBeUndefined());
  });
});
