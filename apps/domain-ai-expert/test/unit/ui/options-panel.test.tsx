// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { CitationDto, ElementView } from "../../../src/api/index.ts";
import { App } from "../../../src/ui/index.ts";
import { SETTINGS_KEY } from "../../../src/ui/settings.ts";
import { answer, fakeClient, usage } from "./fake-client.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const text = "LAB is an environment [[:LAB a :Environment]].";
const citations: CitationDto[] = [{ raw: ":LAB a :Environment", start: text.indexOf("[["), end: text.length - 1, status: "stated", triple: ":LAB a :Environment", iris: [], unconfirmed: false, dependsOnInconsistency: false }];
const lab: ElementView = { element: ":LAB", label: "LAB", triples: [{ triple: ":LAB a :Environment", status: "stated" }] };
const env: ElementView = { element: ":Environment", triples: [{ triple: ":LAB a :Environment", status: "stated" }] };

async function open(client = fakeClient({ chats: [[answer(text, { citations }), usage]], elements: { ":LAB": lab, ":Environment": env } })) {
  render(<App client={client} />);
  fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
  await screen.findByRole("textbox", { name: /question/i });
  return client;
}

async function ask() {
  fireEvent.input(screen.getByRole("textbox", { name: /question/i }), { target: { value: "Q" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  await screen.findByTestId("usage");
}

describe("options panel (spec 0009, FR-8, FR-11, FR-14)", () => {
  it("lists its controls in the spec's order", async () => {
    await open();
    const panel = screen.getByRole("complementary", { name: "Options" });
    const order = ["acme-v2.owl.ttl", "486 stated", "Choose another file", "New conversation", "Export", "Teacher level", "Show technical", "Detail level", "Legend"];
    const at = order.map((t) => panel.textContent!.indexOf(t));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("shows the legend open on a first visit with its five entries, and remembers it folded", async () => {
    await open();
    const legend = screen.getByTestId("legend") as HTMLDetailsElement;
    expect(legend.open).toBe(true);
    const items = [...legend.querySelectorAll("li")].map((li) => li.textContent ?? "");
    expect(items).toHaveLength(5);
    expect(items[0]).toMatch(/stated.*green/i);
    expect(items[1]).toMatch(/inferred.*blue/i);
    expect(items[2]).toMatch(/unverified.*red/i);
    expect(items[3]).toMatch(/steps.*grey/i);
    expect(items[4]).toContain("⚠");
    fireEvent.click(legend.querySelector("summary")!);
    await waitFor(() => expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).legendOpen).toBe(false));
  });

  it("changes every chip with the detail level and stores the choice", async () => {
    await open();
    await ask();
    expect(screen.getByTestId("chip").textContent).toBe("▸");
    fireEvent.change(screen.getByRole("combobox", { name: /detail level/i }), { target: { value: "2" } });
    expect(screen.getByTestId("chip").textContent).toBe(":LAB a :Environment");
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).detailLevel).toBe(2);
  });

  it("restores stored settings and sends the stored teacher level and show technical", async () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ detailLevel: 3, teacherLevel: 1, showTechnical: true, legendOpen: false }));
    const client = await open();
    expect((screen.getByRole("combobox", { name: /teacher level/i }) as HTMLSelectElement).value).toBe("1");
    expect((screen.getByRole("checkbox", { name: /show technical/i }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByTestId("legend") as HTMLDetailsElement).open).toBe(false);
    await ask();
    expect(screen.getByTestId("chip").textContent).toContain("stated");
    expect(client.calls.chats[0]).toEqual({ message: "Q", level: 1, showTechnical: true });
  });

  it("ignores a corrupted stored value without an error", async () => {
    localStorage.setItem(SETTINGS_KEY, "{oops");
    await open();
    expect((screen.getByRole("combobox", { name: /detail level/i }) as HTMLSelectElement).value).toBe("1");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("element panel (spec 0009, FR-13)", () => {
  it("appears on an IRI click, changes on another, and closes with × and on a new conversation", async () => {
    await open();
    await ask();
    expect(screen.queryByRole("complementary", { name: /element/i })).toBeNull();
    fireEvent.click(screen.getByTestId("chip"));
    fireEvent.click(within(screen.getByTestId("chip")).getByRole("button", { name: ":LAB" }));
    const panel = await screen.findByRole("complementary", { name: /element/i });
    await waitFor(() => expect(panel.textContent).toContain("LAB"));
    fireEvent.click(within(screen.getByTestId("chip")).getByRole("button", { name: ":Environment" }));
    await waitFor(() => expect(screen.getByRole("complementary", { name: /element/i }).querySelector("header code")?.textContent).toBe(":Environment"));
    fireEvent.click(within(screen.getByRole("complementary", { name: /element/i })).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("complementary", { name: /element/i })).toBeNull();
    fireEvent.click(within(screen.getByTestId("chip")).getByRole("button", { name: ":LAB" }));
    await screen.findByRole("complementary", { name: /element/i });
    fireEvent.click(screen.getByRole("button", { name: /new conversation/i }));
    await waitFor(() => expect(screen.queryByRole("complementary", { name: /element/i })).toBeNull());
  });
});

describe("side panels (spec 0009, FR-12)", () => {
  it("folds the options panel to a strip and unfolds it, remembering the choice", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /fold options/i }));
    expect(screen.queryByRole("complementary", { name: "Options" })).toBeNull();
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).options.folded).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /unfold options/i }));
    expect(screen.getByRole("complementary", { name: "Options" })).toBeTruthy();
  });

  it("resizes a panel with the arrow keys on its handle", async () => {
    await open();
    const handle = screen.getByRole("separator", { name: /resize options/i });
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).options.width).toBe(280 + 32);
    expect(handle.getAttribute("aria-valuenow")).toBe("312");
  });
});
