// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CitationDto } from "../../../src/api/index.ts";
import { App } from "../../../src/ui/index.ts";
import { answer, fakeClient, usage } from "./fake-client.ts";

afterEach(cleanup);

function cite(text: string, triple: string, status: CitationDto["status"]): CitationDto {
  const start = text.indexOf(`[[${triple}]]`);
  return { raw: triple, start, end: start + triple.length + 4, status, ...(status === "unverified" ? {} : { triple }), iris: [], unconfirmed: false, dependsOnInconsistency: false };
}

async function show(text: string, citations: CitationDto[] = []) {
  render(<App client={fakeClient({ chats: [[answer(text, { citations }), usage]] })} />);
  fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
  fireEvent.input(await screen.findByRole("textbox", { name: /question/i }), { target: { value: "Q" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  await screen.findByTestId("usage");
  return screen.getByTestId("turn");
}

describe("answers as Markdown (FR-1, AC-1, AC-2, AC-3)", () => {
  it("shows a recorded answer as Markdown, with no literal ** # or leading - ", async () => {
    const text = ["## Environments", "", "There are **four** environments:", "", "- LAB", "- DEV", "", "1. first", "2. second", "", "| Env | Order |", "|-----|-------|", "| LAB | 1 |", "", "Use `:LAB`."].join("\n");
    const turn = await show(text);
    expect(turn.querySelector("h2")?.textContent).toBe("Environments");
    expect(turn.querySelector("strong")?.textContent).toBe("four");
    expect(turn.querySelectorAll(".answer ul li")).toHaveLength(2);
    expect(turn.querySelectorAll(".answer ol li")).toHaveLength(2);
    expect(turn.querySelector(".answer table td")?.textContent).toBe("LAB");
    expect(turn.querySelector(".answer p code")?.textContent).toBe(":LAB");
    const answerText = turn.querySelector(".answer")!.textContent!;
    expect(answerText).not.toContain("**");
    expect(answerText).not.toContain("#");
    expect(answerText).not.toMatch(/(^|\n)- /);
  });

  it("puts citations inside a list item and a table cell as chips with their status", async () => {
    const text = "Facts:\n\n- LAB [[:LAB a :Environment]]\n\n| Claim |\n|---|\n| DEV [[:DEV a :Environment]] |\n\nOdd [[:LAB a :Cat]].";
    const turn = await show(text, [cite(text, ":LAB a :Environment", "stated"), cite(text, ":DEV a :Environment", "inferred"), cite(text, ":LAB a :Cat", "unverified")]);
    const chips = screen.getAllByTestId("chip");
    expect(chips.map((c) => c.dataset.status)).toEqual(["stated", "inferred", "unverified"]);
    expect(chips[0]!.closest("li")).toBeTruthy();
    expect(chips[1]!.closest("td")).toBeTruthy();
    expect(turn.textContent).not.toContain("[[");
  });

  it("no script runs and no javascript: href", async () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    const turn = await show('<script>alert(1)</script>\n\nSee <img src=x onerror="alert(2)"> and [this](javascript:alert(3)).');
    expect(turn.querySelector("script")).toBeNull();
    expect(turn.querySelector("img")).toBeNull();
    expect(turn.textContent).toContain("<script>alert(1)</script>");
    expect([...turn.querySelectorAll("a")].some((a) => (a.getAttribute("href") ?? "").startsWith("javascript:"))).toBe(false);
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});
