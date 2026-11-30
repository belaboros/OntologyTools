// @vitest-environment jsdom
// Spec 0002 FR-2, FR-3, FR-10 (AC-2; AC-10 in the UI): the level selector and switching levels.
import { cleanup, fireEvent, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeServer, NS, button, chooseLevel, dragNode, levelSelect, seedLevel, startApp } from "./support.tsx";

let server: FakeServer;
const confirmFn = vi.fn(() => true);
const nodeShown = (container: Element, local: string) => container.querySelector(`g.node[data-key="${NS}${local}"]`) !== null;

beforeEach(() => {
  server = new FakeServer();
  confirmFn.mockClear();
  window.location.hash = "";
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe("level selector (FR-2)", () => {
  it("selector has four entries, level 1 on open, level 1 again after opening another file", async () => {
    const { container } = await startApp(server, confirmFn);
    const select = levelSelect(container);
    expect([...select.options].map((o) => o.textContent)).toEqual(["1: core", "2: basic", "3: detailed", "4: technical"]);
    expect(select.value).toBe("1");
    chooseLevel(container, 3);
    await waitFor(() => expect(levelSelect(container).value).toBe("3"));
    fireEvent.click(button(container, "Open"));
    await waitFor(() => expect(container.querySelector(".file-browser")).not.toBeNull());
    fireEvent.click([...container.querySelectorAll(".file-browser li")].find((li) => li.textContent === "other.owl.ttl")!);
    await waitFor(() => expect(container.querySelector(".file-name")!.textContent).toContain("other.owl.ttl"));
    expect(levelSelect(container).value).toBe("1");
  });

  it("acme at level 1 and 4: only visible elements are drawn", async () => {
    const { container } = await startApp(server, confirmFn);
    expect(nodeShown(container, "PlatformService")).toBe(true);
    expect(nodeShown(container, "AcmeAnalyticalPlatform")).toBe(true);
    for (const hidden of ["Status", "DRAFT", "CONFIRMED", "EXCLUDED", "FROM_SOURCE_ONTOLOGY"]) expect(nodeShown(container, hidden), hidden).toBe(false);
    chooseLevel(container, 4);
    await waitFor(() => expect(nodeShown(container, "Status")).toBe(true));
    for (const local of ["DRAFT", "CONFIRMED", "EXCLUDED", "FROM_SOURCE_ONTOLOGY", "PlatformService"]) expect(nodeShown(container, local), local).toBe(true);
  });

  it("the unsaved marker names the current level and the others (FR-10)", async () => {
    for (const level of [1, 2, 3, 4] as const) await seedLevel(server, level);
    const { container } = await startApp(server, confirmFn);
    expect(container.querySelector(".unsaved")).toBeNull();
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved")!.textContent).toMatch(/^\s*● unsaved\s*$/));
    chooseLevel(container, 2);
    await waitFor(() => expect(levelSelect(container).value).toBe("2"));
    expect(container.querySelector(".unsaved")!.textContent).toMatch(/L1 unsaved/);
    expect(container.querySelector(".unsaved.current")).toBeNull();
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved.current")!.textContent).toMatch(/● unsaved \(also L1\)/));
  });

  it("undo acts on the level shown", async () => {
    for (const level of [1, 2, 3, 4] as const) await seedLevel(server, level);
    const { container } = await startApp(server, confirmFn);
    dragNode(container, `${NS}Dashboard`);
    await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
    chooseLevel(container, 2);
    await waitFor(() => expect(levelSelect(container).value).toBe("2"));
    expect(button(container, "Undo").disabled).toBe(true);
    chooseLevel(container, 1);
    await waitFor(() => expect(button(container, "Undo").disabled).toBe(false));
  });
});

describe("source click on a hidden element (FR-6)", () => {
  it("source click on hidden :DRAFT: no selection, message names level 4, selector stays 1", async () => {
    const { container } = await startApp(server, confirmFn);
    const line = [...container.querySelectorAll(".source .line")].find((l) => l.textContent?.includes(":DRAFT a owl:NamedIndividual, :Status ;"))!;
    fireEvent.click(line);
    await waitFor(() => expect(container.querySelector(".banner-hidden")).not.toBeNull());
    expect(container.querySelector(".banner-hidden")!.textContent).toMatch(/level 4 \(technical\)/);
    expect(container.querySelector("g.node.selected")).toBeNull();
    expect(levelSelect(container).value).toBe("1");
  });

  it("a source click on a visible element still selects it and clears the message", async () => {
    const { container } = await startApp(server, confirmFn);
    const click = (text: string) => fireEvent.click([...container.querySelectorAll(".source .line")].find((l) => l.textContent?.includes(text))!);
    click(":DRAFT a owl:NamedIndividual, :Status ;");
    await waitFor(() => expect(container.querySelector(".banner-hidden")).not.toBeNull());
    click(":Dashboard a owl:Class ;");
    await waitFor(() => expect(container.querySelector(`g.node[data-key="${NS}Dashboard"]`)!.classList.contains("selected")).toBe(true));
    expect(container.querySelector(".banner-hidden")).toBeNull();
  });
});
