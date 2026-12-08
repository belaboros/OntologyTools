// @vitest-environment jsdom
// Spec 0003 T8, T9: Copy for draw.io in the app shell (FR-4, FR-5, FR-6 - FR-8, FR-15, FR-16;
// AC-4, AC-5, AC-6 button, AC-7, AC-13, AC-14).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serializeLayout } from "../../../src/codec/index.ts";
import { openSession, select, visibleGraph, type SessionState } from "../../../src/session/index.ts";
import { App } from "../../../src/ui/shell/index.ts";
import { copyForDrawio } from "../../../src/ui/shell/copy.ts";
import { c1, gridOf, gridTtl, r1, VIA, W, withShapes } from "../../support/grids.ts";
import { makeGreyGrid, openGrid } from "../session/grid-helpers.ts";
import { readModel } from "../drawio/helpers.ts";
import { FakeServer, NS, acme, button, chooseLevel, dragNode, levelSelect, measure, seedLevel, startApp } from "./support.tsx";
import { ORTHOGONAL } from "../../support/guide.ts";

function AppUnderTest({ server }: { server: FakeServer }) {
  return <App client={server} measure={measure} confirm={() => true} />;
}

const open = (text = acme): Promise<SessionState> => openSession({ path: "x.owl.ttl", text, files: {} }, { guide: ORTHOGONAL, measure });
const fakeClipboard = (result: Promise<void> = Promise.resolve()) => ({ writeText: vi.fn((_text: string) => result) });

describe("copyForDrawio (T8)", () => {
  it("AC-13: writes the XML once and reports the counts that are in it", async () => {
    const s = await open();
    const clipboard = fakeClipboard();
    const result = await copyForDrawio(s, ORTHOGONAL, clipboard);
    expect(clipboard.writeText).toHaveBeenCalledTimes(1);
    const model = readModel(clipboard.writeText.mock.calls[0]![0]);
    const visible = visibleGraph(s.graph!, 1);
    expect([model.vertices.length, model.connectors.length]).toEqual([visible.nodes.length, visible.edges.length]);
    expect(result).toEqual({ ok: true, notice: `Copied ${model.vertices.length} shapes and ${model.connectors.length} edges for draw.io` });
  });

  it("singular counts: one shape and no edges / one edge", async () => {
    const s = await open();
    const edge = visibleGraph(s.graph!, 1).edges.find((e) => e.source !== e.target)!;
    expect(await copyForDrawio(select(s, { kind: "nodes", keys: [edge.source] }), ORTHOGONAL, fakeClipboard())).toMatchObject({ notice: "Copied 1 shape and 0 edges for draw.io" });
    const pair = await copyForDrawio(select(s, { kind: "nodes", keys: [edge.source, edge.target] }), ORTHOGONAL, fakeClipboard());
    expect("notice" in pair && pair.notice).toMatch(/^Copied 2 shapes and \d+ edges? for draw\.io$/);
  });

  it("writeText is called before any await, so Safari keeps the user activation", async () => {
    const s = await open();
    const clipboard = fakeClipboard();
    void copyForDrawio(s, ORTHOGONAL, clipboard);
    expect(clipboard.writeText).toHaveBeenCalledTimes(1);
  });

  it("AC-4: edge selected: no write, notice shown", async () => {
    const s = await open();
    const clipboard = fakeClipboard();
    const edge = visibleGraph(s.graph!, 1).edges[0]!;
    expect(await copyForDrawio(select(s, { kind: "edge", key: edge.key }), ORTHOGONAL, clipboard)).toEqual({ ok: false, notice: "An edge cannot be copied on its own. Select shapes, or nothing to copy the whole level." });
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it("AC-17 message (spec 0021): counts the grid and its bars, not the dot; a selected dot is refused", async () => {
    const s = makeGreyGrid(await openGrid(1, `${VIA}:r1 :via :c1 .\n`));
    const clipboard = fakeClipboard();
    const measured = vi.fn((text: string) => text.length * 7);
    expect(await copyForDrawio(select(s, { kind: "nodes", keys: [W] }), ORTHOGONAL, clipboard, measured)).toEqual({ ok: true, notice: "Copied 6 shapes and 0 edges for draw.io" });
    expect(clipboard.writeText.mock.calls[0]![0]).toContain('kind="crossing"');
    expect(measured).toHaveBeenCalled();
    const dot = select(s, { kind: "crossing", grid: W, column: c1, row: r1 });
    expect(await copyForDrawio(dot, ORTHOGONAL, clipboard, measured)).toEqual({ ok: false, notice: "A dot cannot be copied on its own. Select shapes, or nothing to copy the whole level." });
    expect(clipboard.writeText).toHaveBeenCalledTimes(1);
  });

  it("AC-14 message (spec 0022): counts the class shapes of a grid as shapes", async () => {
    const file = serializeLayout({ nodes: { [W]: { x: 0, y: 0, w: 700, h: 500 } }, edges: {}, grids: { [W]: [] } }, withShapes(gridOf(1))[1]);
    const s = await openSession({ path: "x.owl.ttl", text: gridTtl(), files: { 1: file } }, { guide: ORTHOGONAL, measure });
    expect(await copyForDrawio(select(s, { kind: "nodes", keys: [W] }), ORTHOGONAL, fakeClipboard(), measure)).toEqual({ ok: true, notice: "Copied 8 shapes and 0 edges for draw.io" });
  });

  it("AC-5: empty level: no write, notice names the level", async () => {
    const s = await open(readFileSync(join(import.meta.dirname, "../../fixtures/external.owl.ttl"), "utf8"));
    const clipboard = fakeClipboard();
    expect(await copyForDrawio(s, ORTHOGONAL, clipboard)).toEqual({ ok: false, notice: "Nothing to copy at level 1: core." });
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it("AC-14: a refused write gives the browser's message; a missing clipboard says so", async () => {
    const s = await open();
    const refused = fakeClipboard(Promise.reject(new DOMException("Write permission denied.", "NotAllowedError")));
    expect(await copyForDrawio(s, ORTHOGONAL, refused)).toEqual({ ok: false, error: "Copy for draw.io failed: Write permission denied." });
    expect(await copyForDrawio(s, ORTHOGONAL, undefined)).toEqual({ ok: false, error: "Copy for draw.io failed: the browser gives no clipboard access." });
  });

  it("FR-8: the state is not changed", async () => {
    const s = select(await open(), { kind: "nodes", keys: [`${NS}PlatformService`] });
    const snapshot = structuredClone({ levels: s.levels, selection: s.selection, banners: s.banners, level: s.level });
    await copyForDrawio(s, ORTHOGONAL, fakeClipboard());
    expect({ levels: s.levels, selection: s.selection, banners: s.banners, level: s.level }).toEqual(snapshot);
  });
});

describe("Copy for draw.io in the app (T9)", () => {
  let server: FakeServer;
  let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;

  beforeEach(async () => {
    server = new FakeServer();
    for (const level of [1, 2] as const) await seedLevel(server, level);
    window.location.hash = "";
    Element.prototype.scrollIntoView = vi.fn();
    writeText = vi.fn((_text: string) => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  /** Unsaved moves and undo history at levels 2 and 1 (level 1 shown); the dragged shape stays selected. */
  async function editedApp() {
    const utils = await startApp(server, () => true);
    const { container } = utils;
    chooseLevel(container, 2);
    await waitFor(() => expect(levelSelect(container).value).toBe("2"));
    dragNode(container, `${NS}Dashboard`);
    chooseLevel(container, 1);
    await waitFor(() => expect(levelSelect(container).value).toBe("1"));
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved.current")?.textContent).toContain("also L2"));
    return utils;
  }

  const editorState = (c: Element) => ({ toolbar: c.querySelector(".toolbar")!.innerHTML, workspace: c.querySelector(".workspace")!.innerHTML });

  it("AC-6, AC-7, AC-13: the button and Cmd/Ctrl+C write the same text and change no editor state", async () => {
    const { container } = await editedApp();
    const before = editorState(container);
    fireEvent.click(button(container, "Copy for draw.io"));
    await waitFor(() => expect(container.querySelector(".banner-info")?.textContent).toMatch(/^Copied \d+ shapes? and \d+ edges? for draw\.io/));
    expect(editorState(container)).toEqual(before);
    fireEvent.keyDown(container.querySelector("svg.diagram")!, { key: "c", metaKey: true, ctrlKey: true });
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(writeText.mock.calls[1]![0]).toBe(writeText.mock.calls[0]![0]);
    expect(editorState(container)).toEqual(before);
    const model = readModel(writeText.mock.calls[0]![0]);
    expect(container.querySelector(".banner-info")!.textContent).toContain(`Copied ${model.vertices.length} shape${model.vertices.length === 1 ? "" : "s"} and ${model.connectors.length} edge${model.connectors.length === 1 ? "" : "s"}`);
    expect(container.querySelector(".banner-info")!.getAttribute("role")).toBe("status");
    fireEvent.click(button(container, "Undo"));
    await waitFor(() => expect(container.querySelector(".unsaved.current")).toBeNull());
  });

  it("AC-7: a selection is kept and only the selected shapes are copied", async () => {
    const { container } = await editedApp();
    fireEvent.pointerDown(container.querySelector(`g.node[data-key="${NS}PlatformService"]`)!, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(window, { clientX: 5, clientY: 5 });
    await waitFor(() => expect(container.querySelector("g.node.selected")).not.toBeNull());
    const before = editorState(container);
    fireEvent.click(button(container, "Copy for draw.io"));
    await waitFor(() => expect(container.querySelector(".banner-info")?.textContent).toContain("Copied 1 shape and 0 edges"));
    expect(editorState(container)).toEqual(before);
    expect(readModel(writeText.mock.calls[0]![0]).vertices.map((v) => v.data.iri)).toEqual([`${NS}PlatformService`]);
  });

  it("AC-13: the notice disappears after 4 s without user action", async () => {
    const { container } = await startApp(server, () => true);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(button(container, "Copy for draw.io"));
    await waitFor(() => expect(container.querySelector(".banner-info")).not.toBeNull());
    await act(() => {
      vi.advanceTimersByTime(3900);
    });
    expect(container.querySelector(".banner-info")).not.toBeNull();
    await act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(container.querySelector(".banner-info")).toBeNull();
  });

  it("AC-14: a refused write shows an error banner; layout, selection and unsaved state are unchanged", async () => {
    const { container } = await editedApp();
    writeText.mockImplementation(() => Promise.reject(new DOMException("Write permission denied.", "NotAllowedError")));
    const before = editorState(container);
    fireEvent.click(button(container, "Copy for draw.io"));
    await waitFor(() => expect(container.querySelector(".banner-error")?.textContent).toContain("Copy for draw.io failed: Write permission denied."));
    expect(container.querySelector(".banner-info")).toBeNull();
    expect(editorState(container)).toEqual(before);
  });

  it("AC-14: no Clipboard API is reported as a failure", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    const { container } = await startApp(server, () => true);
    fireEvent.click(button(container, "Copy for draw.io"));
    await waitFor(() => expect(container.querySelector(".banner-error")?.textContent).toContain("the browser gives no clipboard access"));
  });

  it("FR-6: the button is disabled without a diagram", async () => {
    server.files.set("acme-v2.owl.ttl", "not turtle .");
    const utils = await import("@testing-library/preact").then(({ render }) => render(<AppUnderTest server={server} />));
    await waitFor(() => expect(utils.container.querySelector(".parse-error")).not.toBeNull());
    expect(button(utils.container, "Copy for draw.io").disabled).toBe(true);
  });
});
