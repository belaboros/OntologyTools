// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../../src/ui/shell/index.ts";
import { FakeServer, NS, acme, button, dragNode, measure, seedLevel, startApp } from "./support.tsx";

let server: FakeServer;
let confirmAnswer: boolean;
const confirmFn = vi.fn(() => confirmAnswer);

beforeEach(() => {
  server = new FakeServer();
  confirmAnswer = true;
  confirmFn.mockClear();
  window.location.hash = "";
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

const seedLevel1 = () => seedLevel(server);
const start = () => startApp(server, confirmFn);

describe("app shell (FR-2, FR-3, FR-17 – FR-22)", () => {
  it("opens the initial file: source left, diagram right", async () => {
    const { container } = await start();
    const panes = container.querySelectorAll(".pane");
    expect(panes[0]!.querySelector(".source")).not.toBeNull();
    expect(panes[1]!.querySelector("svg.diagram")).not.toBeNull();
    expect(container.querySelector(".file-name")!.textContent).toContain("acme-v2.owl.ttl");
  });

  it("a #file= hash wins over the initial file", async () => {
    window.location.hash = "#file=other.owl.ttl";
    const { container } = await start();
    expect(container.querySelector(".file-name")!.textContent).toContain("other.owl.ttl");
  });

  it("unsaved marker after an edit; Save writes the layout and clears it", async () => {
    await seedLevel1();
    const { container } = await start();
    expect(container.querySelector(".unsaved")).toBeNull();
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
    fireEvent.click(button(container, "Save"));
    await waitFor(() => expect(container.querySelector(".unsaved")).toBeNull());
    expect(server.saves.map(([path, , level]) => [path, level])).toEqual([["acme-v2.owl.ttl", 1]]);
    expect(JSON.parse(server.saves[0]![1]).format).toBe("ontology-diagram-editor/layout");
  });

  it("Cmd/Ctrl-S saves, Cmd/Ctrl-Z undoes, Cmd/Ctrl-Shift-Z redoes", async () => {
    const { container } = await start();
    const before = container.querySelector(`g.node[data-key="${NS}Dashboard"]`)!.getAttribute("transform");
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    await waitFor(() => expect(container.querySelector(`g.node[data-key="${NS}Dashboard"]`)!.getAttribute("transform")).toBe(before));
    fireEvent.keyDown(window, { key: "z", metaKey: true, shiftKey: true });
    await waitFor(() => expect(container.querySelector(`g.node[data-key="${NS}Dashboard"]`)!.getAttribute("transform")).not.toBe(before));
    const event = new KeyboardEvent("keydown", { key: "s", ctrlKey: true, cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    await waitFor(() => expect(server.saves).toHaveLength(1));
  });

  it("opening another file while unsaved asks first", async () => {
    const { container } = await start();
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
    fireEvent.click(button(container, "Open"));
    await waitFor(() => expect(container.querySelector(".file-browser")).not.toBeNull());
    confirmAnswer = false;
    fireEvent.click([...container.querySelectorAll(".file-browser li")].find((li) => li.textContent === "other.owl.ttl")!);
    expect(confirmFn).toHaveBeenCalled();
    expect(container.querySelector(".file-name")!.textContent).toContain("acme-v2.owl.ttl");
  });

  it("the file browser lists folders and files and opens a picked file", async () => {
    server.initialFile = undefined;
    const { container } = render(<App client={server} measure={measure} confirm={confirmFn} />);
    await waitFor(() => expect(container.querySelector(".file-browser li")).not.toBeNull());
    expect([...container.querySelectorAll(".file-browser li")].map((li) => li.textContent)).toEqual(["sub/", "acme-v2.owl.ttl", "other.owl.ttl"]);
    fireEvent.click([...container.querySelectorAll(".file-browser li")].find((li) => li.textContent === "acme-v2.owl.ttl")!);
    await waitFor(() => expect(container.querySelector("svg.diagram")).not.toBeNull(), { timeout: 5000 });
  });

  it("reopening with a changed layout shows the merge report", async () => {
    const first = await start();
    fireEvent.click(button(first.container, "Save"));
    await waitFor(() => expect(server.saves).toHaveLength(1));
    cleanup();
    server.files.set("acme-v2.owl.ttl", acme + "\n:Brand a owl:Class ; :level 1 .\n");
    const { container } = await start();
    expect(container.querySelector(".banner")!.textContent).toContain("1 new, 0 removed");
  });

  it("a parse error on open shows the error and its line, the source, and no diagram", async () => {
    server.files.set("acme-v2.owl.ttl", "@prefix : <http://x#> .\n:a :b\n");
    const { container } = render(<App client={server} measure={measure} confirm={confirmFn} />);
    await waitFor(() => expect(container.querySelector(".parse-error")).not.toBeNull());
    expect(container.querySelector(".parse-error")!.textContent).toMatch(/line 3/);
    expect(container.querySelector(".source")).not.toBeNull();
    expect(container.querySelector("svg.diagram")).toBeNull();
  });

  it("a change on disk reloads source and diagram; a broken one shows a banner", async () => {
    await seedLevel1();
    const { container } = await start();
    server.files.set("acme-v2.owl.ttl", acme + "\n:Brand a owl:Class ; :level 1 .\n");
    server.listeners.get("acme-v2.owl.ttl")!("changed");
    await waitFor(() => expect(container.querySelector(`g.node[data-key="${NS}Brand"]`)).not.toBeNull());
    expect(container.querySelector(".source")!.textContent).toContain(":Brand a owl:Class");
    server.files.set("acme-v2.owl.ttl", acme + "\n:oops :p\n");
    server.listeners.get("acme-v2.owl.ttl")!("changed");
    await waitFor(() => expect(container.querySelector(".banner")!.textContent).toMatch(/no longer parses/));
    expect(container.querySelector(`g.node[data-key="${NS}Brand"]`)).not.toBeNull();
  });

  it("a change on disk while unsaved asks before reloading", async () => {
    await seedLevel1();
    const { container } = await start();
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
    confirmAnswer = false;
    server.files.set("acme-v2.owl.ttl", acme + "\n:Brand a owl:Class .\n");
    server.listeners.get("acme-v2.owl.ttl")!("changed");
    await waitFor(() => expect(confirmFn).toHaveBeenCalled());
    expect(container.querySelector(`g.node[data-key="${NS}Brand"]`)).toBeNull();
  });

  it("a failed save keeps the unsaved marker and shows the error", async () => {
    const { container } = await start();
    dragNode(container, `${NS}Dashboard`);
    server.saveError = "The folder is not writable";
    fireEvent.click(button(container, "Save"));
    await waitFor(() => expect(container.querySelector(".banner")!.textContent).toMatch(/Save of level 1 \(core\) failed: The folder is not writable/));
    expect(container.querySelector(".unsaved")).not.toBeNull();
  });

  it("selecting a node highlights its source lines and shows its details", async () => {
    const { container } = await start();
    const node = container.querySelector(`g.node[data-key="${NS}PlatformService"]`)!;
    fireEvent.pointerDown(node, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(window, { clientX: 5, clientY: 5 });
    await waitFor(() => expect(container.querySelector(".source .hl")).not.toBeNull());
    expect(container.querySelector(".source .hl")!.textContent).toContain(":PlatformService a owl:Class");
    expect(container.querySelector(".details")!.textContent).toContain(`${NS}PlatformService`);
  });

  it("clicking a source line selects that element in the diagram", async () => {
    const { container } = await start();
    const line = [...container.querySelectorAll(".source .line")].find((l) => l.textContent?.includes(":Dashboard a owl:Class ;"))!;
    fireEvent.click(line);
    await waitFor(() => expect(container.querySelector(`g.node[data-key="${NS}Dashboard"]`)!.classList.contains("selected")).toBe(true));
  });

  it("the ontology panel lists undrawn properties; selecting one shows its details", async () => {
    const { container } = await start();
    const item = [...container.querySelectorAll(".details .undrawn-property")].find((li) => li.textContent?.includes("owned by"))!;
    expect(item).toBeDefined();
    fireEvent.click(item);
    await waitFor(() => expect(container.querySelector(".details")!.textContent).toContain("The team that is accountable for an element."));
    const details = container.querySelector(".details")!.textContent!;
    expect(details).toContain(`${NS}ownedBy`);
    expect(details).toContain(":DRAFT");
    expect(details).toContain("1");
  });

  it("asks before leaving the page while unsaved", async () => {
    await seedLevel1();
    const { container } = await start();
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });
});
