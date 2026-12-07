// @vitest-environment jsdom
// Spec 0002 FR-11, NFR reliability (AC-11, AC-22): Save writes every unsaved level, each on its own.
import { cleanup, fireEvent, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeServer, NS, button, chooseLevel, dragNode, levelSelect, seedLevel, startApp } from "./support.tsx";

let server: FakeServer;
let confirmAnswer = true;
const confirmFn = vi.fn(() => confirmAnswer);

beforeEach(async () => {
  server = new FakeServer();
  for (const level of [1, 2, 3, 4] as const) await seedLevel(server, level);
  confirmAnswer = true;
  confirmFn.mockClear();
  window.location.hash = "";
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

/** Moves Dashboard at level 1 and at level 2, leaving level 2 shown. */
async function editLevels1And2(container: Element) {
  dragNode(container, `${NS}Dashboard`);
  await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
  chooseLevel(container, 2);
  await waitFor(() => expect(levelSelect(container).value).toBe("2"));
  dragNode(container, `${NS}Dashboard`);
  await waitFor(() => expect(container.querySelector(".unsaved.current")).not.toBeNull());
}

describe("saving levels (FR-11)", () => {
  it("Save writes exactly L1 and L2; no marker after", async () => {
    const { container } = await startApp(server, confirmFn);
    await editLevels1And2(container);
    fireEvent.click(button(container, "Save"));
    await waitFor(() => expect(container.querySelector(".unsaved")).toBeNull());
    expect(server.saves.map(([path, , level]) => `${path} L${level}`).sort()).toEqual(["acme-v2.owl.ttl L1", "acme-v2.owl.ttl L2"]);
  });

  it("opening another file with level 2 unsaved asks to confirm", async () => {
    const { container } = await startApp(server, confirmFn);
    chooseLevel(container, 2);
    await waitFor(() => expect(levelSelect(container).value).toBe("2"));
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
    chooseLevel(container, 1);
    await waitFor(() => expect(levelSelect(container).value).toBe("1"));
    expect(container.querySelector(".unsaved.current")).toBeNull();
    fireEvent.click(button(container, "Open"));
    await waitFor(() => expect(container.querySelector(".file-browser")).not.toBeNull());
    confirmAnswer = false;
    fireEvent.click([...container.querySelectorAll(".file-browser li")].find((li) => li.textContent === "other.owl.ttl")!);
    expect(confirmFn).toHaveBeenCalled();
    expect(container.querySelector(".file-name")!.textContent).toContain("acme-v2.owl.ttl");
  });

  it("L2 fails, L1 succeeds: error names level 2, L2 stays unsaved, L1 not", async () => {
    const { container } = await startApp(server, confirmFn);
    await editLevels1And2(container);
    server.saveError = "The folder is not writable";
    server.failLevels.add(2);
    fireEvent.click(button(container, "Save"));
    await waitFor(() => expect(container.querySelector(".banner-save-failed")!.textContent).toMatch(/level 2 \(basic\) failed: The folder is not writable/));
    expect(server.saves.map(([, , level]) => level)).toEqual([1]);
    expect(container.querySelector(".unsaved.current")!.textContent).not.toMatch(/L1/);
    chooseLevel(container, 1);
    await waitFor(() => expect(levelSelect(container).value).toBe("1"));
    expect(container.querySelector(".unsaved.current")).toBeNull();
    expect(container.querySelector(".unsaved")!.textContent).toMatch(/L2 unsaved/);
  });

  it("AC-10 Save writes levels 2 and 3", async () => {
    const [resource, dashboard] = [`${NS}PlatformResource`, `${NS}Dashboard`];
    const { container } = await startApp(server, confirmFn);
    const selectShape = async (key: string) => {
      const node = container.querySelector(`g.node[data-key="${key}"], g.frame[data-key="${key}"] rect.frame-label-hit`)!;
      fireEvent.pointerDown(node, { button: 0, clientX: 10, clientY: 10 });
      fireEvent.pointerUp(window, { clientX: 10, clientY: 10 });
      await waitFor(() => expect(container.querySelector(".details > div > .iri")?.textContent).toBe(key));
    };
    chooseLevel(container, 2);
    await waitFor(() => expect(levelSelect(container).value).toBe("2"));
    await selectShape(resource);
    fireEvent.click(button(container, "Convert to frame"));
    await waitFor(() => expect(button(container, "Convert to shape")).toBeDefined());
    fireEvent.click(container.querySelector(`.frame-members li[data-key="${dashboard}"] input`)!);
    await waitFor(() => expect(container.querySelector<HTMLInputElement>(`.frame-members li[data-key="${dashboard}"] input`)!.checked).toBe(true));
    fireEvent.click(button(container, "Save"));
    await waitFor(() => expect(container.querySelector(".unsaved")).toBeNull());
    expect(server.saves.map(([, , level]) => level).sort()).toEqual([2, 3, 4]);
    const saved = (level: number) => JSON.parse(server.layouts.get(`acme-v2.owl.ttl.L${level}.json`)!).frames[resource];
    expect(saved(2)).toMatchObject({ made: true, members: [dashboard] });
    expect(saved(3)).toEqual({ x: expect.any(Number), y: expect.any(Number), w: expect.any(Number), h: expect.any(Number) });
  });
});
