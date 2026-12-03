// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { StreamEvent } from "../../../src/api/index.ts";
import { App, SseParser } from "../../../src/ui/index.ts";
import { answer, fakeClient, usage } from "./fake-client.ts";

afterEach(cleanup);

async function ask(client: ReturnType<typeof fakeClient>, question = "What is LAB?") {
  render(<App client={client} />);
  fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
  fireEvent.input(await screen.findByRole("textbox", { name: /question/i }), { target: { value: question } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
}

describe("streaming (FR-17, AC-16)", () => {
  it("shows the text as it arrives, then tokens, cost and elapsed time", async () => {
    const client = fakeClient({ chats: [[{ type: "text_delta", text: "LAB is " }, 40, { type: "text_delta", text: "the first environment." }, 40, answer("LAB is the first environment."), usage]] });
    await ask(client);
    const turn = await screen.findByTestId("turn");
    await waitFor(() => expect(turn.textContent).toContain("LAB is"));
    expect(turn.textContent).not.toContain("first environment");
    expect(turn.textContent).not.toMatch(/tokens/);
    await waitFor(() => expect(turn.textContent).toContain("LAB is the first environment."));
    const line = await screen.findByTestId("usage");
    expect(line.textContent).toContain("1,200 in");
    expect(line.textContent).toContain("80 out");
    expect(line.textContent).toContain("$0.0064");
    expect(line.textContent).toContain("2.3 s");
  });

  it("renders a streamed bullet list as a list before the answer arrives (spec 0009, AC-4)", async () => {
    const deltas = ["Steps:\n\n- LAB", " [[:LAB a :Environment]]\n- DE", "V [[:DEV a"];
    const final = "Steps:\n\n- LAB [[:LAB a :Environment]]\n- DEV [[:DEV a :Environment]]";
    const client = fakeClient({ chats: [[...deltas.flatMap((text) => [{ type: "text_delta", text } as StreamEvent, 40]), 200, answer(final), usage]] });
    await ask(client);
    const turn = await screen.findByTestId("turn");
    await waitFor(() => expect([...turn.querySelectorAll("ul li")].map((li) => li.textContent)).toEqual([expect.stringContaining("LAB"), "DEV"]));
    expect(turn.querySelectorAll("[data-testid=chip-pending]")).toHaveLength(1);
    expect(turn.textContent).not.toContain("[[");
    expect(turn.querySelector("[data-testid=usage]")).toBeNull();
    await screen.findByTestId("usage");
  });

  it("says n/a when the price is unknown", async () => {
    await ask(fakeClient({ chats: [[answer("Hi."), { ...usage, costUsd: null } as StreamEvent]] }));
    expect((await screen.findByTestId("usage")).textContent).toContain("n/a");
  });

  it("shows an error on the turn with a retry that asks the same question again", async () => {
    const client = fakeClient({ chats: [[{ type: "error", kind: "rate_limit", message: "The Claude API is rate limiting requests; try again shortly." }, { ...usage, inputTokens: 0, outputTokens: 0 } as StreamEvent], [answer("Now it works."), usage]] });
    await ask(client);
    expect((await screen.findByRole("alert")).textContent).toContain("rate limiting");
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    await screen.findByText("Now it works.");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
    expect(client.calls.chats.map((c) => c.message)).toEqual(["What is LAB?", "What is LAB?"]);
  });
});

describe("SseParser", () => {
  it("parses events split across chunks", () => {
    const parser = new SseParser();
    const a = parser.push('event: text_delta\ndata: {"type":"text_delta","te');
    const b = parser.push('xt":"Hi"}\n\nevent: usage\ndata: {"type":"usage"');
    const c = parser.push("}\n\n");
    expect(a).toEqual([]);
    expect(b).toEqual([{ type: "text_delta", text: "Hi" }]);
    expect(c).toEqual([{ type: "usage" }]);
  });
});
