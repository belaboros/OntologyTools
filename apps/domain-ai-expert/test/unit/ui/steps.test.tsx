// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { StreamEvent } from "../../../src/api/index.ts";
import { App } from "../../../src/ui/index.ts";
import { answer, fakeClient, usage } from "./fake-client.ts";

afterEach(cleanup);

const call = (n: number, ok = true): StreamEvent => ({ type: "tool_call", id: `t${n}`, name: ok ? "search" : "describe", input: ok ? { query: `LAB ${n}` } : { element: ":Nope" }, ok, ...(ok ? {} : { error: "No such element" }) });

async function ask(chat: (StreamEvent | number)[]) {
  render(<App client={fakeClient({ chats: [chat] })} />);
  fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
  fireEvent.input(await screen.findByRole("textbox", { name: /question/i }), { target: { value: "Q" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
}

const steps = () => screen.getByTestId("steps") as HTMLDetailsElement;
const items = () => [...steps().querySelectorAll("li")].map((li) => li.textContent ?? "");

describe("steps chip (spec 0009, FR-9)", () => {
  it("the steps chip is open while the turn runs, folds to '3 steps' on the answer, and reopens with inputs and the error", async () => {
    await ask([call(1), 60, call(2), 60, call(3, false), 150, answer("Done."), usage]);
    await waitFor(() => expect(items()).toHaveLength(1));
    expect(steps().open).toBe(true);
    await waitFor(() => expect(items()).toHaveLength(3));
    expect(steps().open).toBe(true);
    await screen.findByTestId("usage");
    await waitFor(() => expect(steps().open).toBe(false));
    expect(steps().querySelector("summary")?.textContent).toBe("3 steps");
    fireEvent.click(steps().querySelector("summary")!);
    await waitFor(() => expect(steps().open).toBe(true));
    expect(items()[0]).toContain("search");
    expect(items()[0]).toContain('"query":"LAB 1"');
    expect(items()[2]).toContain("describe");
    expect(items()[2]).toContain('":Nope"');
    expect(items()[2]).toContain("No such element");
    fireEvent.click(steps().querySelector("summary")!);
    await waitFor(() => expect(steps().open).toBe(false));
  });

  it("the steps chip folds when the turn ends in an error", async () => {
    await ask([call(1), 60, { type: "error", kind: "rate_limit", message: "Rate limited." }, usage]);
    await screen.findByRole("alert");
    await waitFor(() => expect(steps().open).toBe(false));
    expect(steps().querySelector("summary")?.textContent).toBe("1 step");
  });

  it("shows no steps chip for an answer without tool calls", async () => {
    await ask([answer("Hi."), usage]);
    await screen.findByTestId("usage");
    expect(screen.queryByTestId("steps")).toBeNull();
  });

  it("lists every tool call with its input, and the cap notice (spec 0008, FR-6, AC-6)", async () => {
    const notice = "The tool-call limit (4) was reached; this answer uses the evidence gathered so far.";
    await ask([call(1), call(2), call(3), call(4, false), answer("Partial answer.", { capReached: true, notice }), usage]);
    await screen.findByText("Partial answer.");
    expect(items()).toHaveLength(4);
    expect(items()[0]).toContain("search");
    expect(items()[0]).toContain('"query":"LAB 1"');
    expect(items()[3]).toContain("describe");
    expect(items()[3]).toContain("No such element");
    expect(screen.getByText(notice)).toBeTruthy();
  });
});
