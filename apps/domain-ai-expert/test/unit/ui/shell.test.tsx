// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../../../src/ui/index.ts";
import { answer, fakeClient, usage } from "./fake-client.ts";

// Spec 0009: settings are kept in localStorage; each test starts from a first visit.
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("the app shell (FR-1, FR-2, FR-14, FR-18)", () => {
  it("lists the .ttl files to choose from and opens the chosen one (AC-1)", async () => {
    const client = fakeClient();
    render(<App client={client} />);
    fireEvent.click(await screen.findByRole("button", { name: "other/b.ttl" }));
    expect(await screen.findByRole("textbox", { name: /question/i })).toBeTruthy();
    expect(client.calls.opened).toEqual(["other/b.ttl"]);
    expect(screen.getByText(/486 stated/)).toBeTruthy();
  });

  it("opens the file given on the command line at once (AC-1)", async () => {
    const client = fakeClient({ files: { root: "data", files: ["acme-v2.owl.ttl"], initial: "acme-v2.owl.ttl" } });
    render(<App client={client} />);
    expect(await screen.findByRole("textbox", { name: /question/i })).toBeTruthy();
    expect(client.calls.opened).toEqual(["acme-v2.owl.ttl"]);
  });

  it("shows a load error with its line and starts no chat (AC-2)", async () => {
    const client = fakeClient({ open: () => ({ ok: false, error: "Unexpected token", line: 7 }) });
    render(<App client={client} />);
    fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Unexpected token");
    expect(alert.textContent).toContain("line 7");
    expect(screen.queryByRole("textbox", { name: /question/i })).toBeNull();
  });

  it("shows an inconsistency notice with its chain when the file loads (AC-17)", async () => {
    const clash = { rule: "cax-dw", children: [{ triple: ":Tom a :Cat", kind: "stated" as const, children: [] }, { triple: ":Tom a :Dog", kind: "inferred" as const, rule: "cax-sco", children: [{ triple: ":Tom a :Puppy", kind: "stated" as const, children: [] }, { triple: ":Puppy rdfs:subClassOf :Dog", kind: "stated" as const, children: [] }] }] };
    const client = fakeClient({ open: (file) => ({ ok: true, summary: { file, statedTriples: 6, inferredTriples: 3, elements: 5, inconsistencies: [clash], ignoredImports: [] } }) });
    render(<App client={client} />);
    fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
    const notice = await screen.findByRole("region", { name: /inconsistent/i });
    expect(notice.textContent).toContain("cax-dw");
    expect(notice.textContent).toContain(":Tom a :Cat");
    expect(notice.textContent).toContain(":Puppy rdfs:subClassOf :Dog");
    expect(notice.textContent).toContain("cax-sco");
  });

  it("sends the chosen level and show-technical with each question, default level 3 (FR-14)", async () => {
    const client = fakeClient({ chats: [[answer("One."), usage], [answer("Two."), usage]] });
    render(<App client={client} />);
    fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
    const box = await screen.findByRole("textbox", { name: /question/i });
    fireEvent.input(box, { target: { value: "What is LAB?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    await screen.findByText("One.");
    fireEvent.change(screen.getByRole("combobox", { name: /teacher level/i }), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /show technical/i }));
    fireEvent.input(box, { target: { value: "And DEV?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    await screen.findByText("Two.");
    expect(client.calls.chats).toEqual([
      { message: "What is LAB?", level: 3, showTechnical: false },
      { message: "And DEV?", level: 1, showTechnical: true },
    ]);
  });

  it("starts a new conversation: clears the turns and tells the server", async () => {
    const client = fakeClient({ chats: [[answer("One."), usage]] });
    render(<App client={client} />);
    fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
    fireEvent.input(await screen.findByRole("textbox", { name: /question/i }), { target: { value: "Q" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    await screen.findByText("One.");
    fireEvent.click(screen.getByRole("button", { name: /new conversation/i }));
    await waitFor(() => expect(screen.queryByText("One.")).toBeNull());
    expect(client.calls.newConversations).toBe(1);
  });
});
