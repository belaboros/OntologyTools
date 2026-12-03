// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { StreamEvent } from "../../../src/api/index.ts";
import { App } from "../../../src/ui/index.ts";
import { answer, fakeClient, usage } from "./fake-client.ts";

afterEach(cleanup);

describe("tool calls (FR-6, AC-6)", () => {
  it("lists every tool call with its input, and the cap notice", async () => {
    const calls: StreamEvent[] = [1, 2, 3].map((n) => ({ type: "tool_call", id: `t${n}`, name: "search", input: { query: `LAB ${n}` }, ok: true }));
    calls.push({ type: "tool_call", id: "t4", name: "describe", input: { element: ":Nope" }, ok: false, error: "No such element" });
    const notice = "The tool-call limit (4) was reached; this answer uses the evidence gathered so far.";
    render(<App client={fakeClient({ chats: [[...calls, answer("Partial answer.", { capReached: true, notice }), usage]] })} />);
    fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
    fireEvent.input(await screen.findByRole("textbox", { name: /question/i }), { target: { value: "Q" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    const list = await screen.findByRole("list", { name: /tool calls/i });
    await screen.findByText("Partial answer.");
    const items = [...list.querySelectorAll("li")].map((li) => li.textContent);
    expect(items).toHaveLength(4);
    expect(items[0]).toContain("search");
    expect(items[0]).toContain('"query":"LAB 1"');
    expect(items[3]).toContain("describe");
    expect(items[3]).toContain("No such element");
    expect(screen.getByText(notice)).toBeTruthy();
  });
});
