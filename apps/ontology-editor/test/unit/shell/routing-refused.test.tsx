// @vitest-environment jsdom
// Spec 0025, edge case: if edge-layouter refuses an input, the layout stays and a banner says why.
import { cleanup, fireEvent, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FakeServer, NS, button, dragNode, seedLevel, startApp } from "./support.tsx";
import { placeOf } from "../../support/canvas.ts";

const refuse = vi.hoisted(() => ({ on: false }));
vi.mock("@diagram-layout/edge-layouter", async (importOriginal) => {
  const real = await importOriginal<typeof import("@diagram-layout/edge-layouter")>();
  const orRefuse =
    <A extends unknown[], R>(route: (...args: A) => R) =>
    (...args: A): R => {
      if (refuse.on) throw new Error("bad input");
      return route(...args);
    };
  return { ...real, layoutEdges: orRefuse(real.layoutEdges), rerouteEdges: orRefuse(real.rerouteEdges) };
});

beforeEach(() => {
  refuse.on = false;
  window.location.hash = "";
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

it("Layout Nodes 0 keeps the layout and shows the reason", async () => {
  const server = new FakeServer();
  await seedLevel(server);
  const { container } = await startApp(server, () => true);
  const id = `${NS}Dashboard`;
  dragNode(container, id);
  await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
  const before = placeOf(container, id);
  fireEvent.click(container.querySelector('button[aria-label="Zoom in"]')!);
  const viewOf = () => container.querySelector("g.viewport")!.getAttribute("transform");
  const view = viewOf();
  refuse.on = true;
  fireEvent.click(button(container, "Layout Nodes 0"));
  await waitFor(() => expect(container.textContent).toContain("The change could not be made: bad input"));
  expect(placeOf(container, id)).toBe(before);
  expect(viewOf()).toBe(view);
});
