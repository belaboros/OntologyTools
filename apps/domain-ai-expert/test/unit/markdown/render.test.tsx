// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MarkdownView, withSlots } from "../../../src/markdown/index.ts";

afterEach(cleanup);

const chip = (i: number) => <span data-testid="slot">#{i}</span>;
const ranges = (text: string, marks: string[]) => marks.map((m) => ({ start: text.indexOf(m), end: text.indexOf(m) + m.length }));
const show = (text: string) => render(<MarkdownView text={text} renderSlot={chip} />).container;

describe("withSlots", () => {
  it("replaces each range with a sentinel for its slot number", () => {
    const text = "a [[x]] b [[y]] c";
    const out = withSlots(text, [
      { start: 2, end: 7 },
      { start: 10, end: 15 },
    ]);
    expect(out).toBe("a 0 b 1 c");
  });

  it("strips sentinel characters the text already had", () => {
    expect(withSlots("abc [[x]]", [{ start: 6, end: 11 }])).toBe("abc 0");
  });
});

describe("MarkdownView (AC-1)", () => {
  it("renders headings, emphasis, lists, tables and code as elements", () => {
    const md = ["# Title", "", "Some **bold** and *em* text with `code`.", "", "- one", "- two", "", "1. first", "2. second", "", "| A | B |", "|---|:-:|", "| 1 | 2 |", "", "```ts", "let x = 1;", "```", "", "> quoted"].join("\n");
    const root = show(md);
    expect(root.querySelector("h1")?.textContent).toBe("Title");
    expect(root.querySelector("strong")?.textContent).toBe("bold");
    expect(root.querySelector("em")?.textContent).toBe("em");
    expect(root.querySelector("p code")?.textContent).toBe("code");
    expect([...root.querySelectorAll("ul > li")].map((li) => li.textContent)).toEqual(["one", "two"]);
    expect([...root.querySelectorAll("ol > li")].map((li) => li.textContent)).toEqual(["first", "second"]);
    expect([...root.querySelectorAll("table thead th")].map((th) => th.textContent)).toEqual(["A", "B"]);
    expect([...root.querySelectorAll("table tbody td")].map((td) => td.textContent)).toEqual(["1", "2"]);
    expect(root.querySelector("table")?.parentElement?.classList.contains("table-scroll")).toBe(true);
    expect(root.querySelector("pre code")?.textContent).toBe("let x = 1;");
    expect(root.querySelector("blockquote")?.textContent).toContain("quoted");
    expect(root.textContent).not.toMatch(/\*\*|^#|^- /m);
  });

  it("keeps safe links, opening in a new tab without opener", () => {
    const a = show("See [docs](https://example.org/x) or [mail](mailto:a@b.c).").querySelectorAll("a");
    expect(a).toHaveLength(2);
    expect(a[0]!.getAttribute("href")).toBe("https://example.org/x");
    expect(a[0]!.getAttribute("target")).toBe("_blank");
    expect(a[0]!.getAttribute("rel")).toBe("noopener noreferrer");
    expect(a[1]!.getAttribute("href")).toBe("mailto:a@b.c");
  });

  it("puts slots in text, inline code, list items and table cells", () => {
    const text = "Claim [[a]].\n\n- item [[b]]\n\n| X |\n|---|\n| cell [[c]] |\n\n`code [[d]]`";
    const md = withSlots(text, ranges(text, ["[[a]]", "[[b]]", "[[c]]", "[[d]]"]));
    const root = show(md);
    const slots = [...root.querySelectorAll("[data-testid=slot]")];
    expect(slots.map((s) => s.textContent)).toEqual(["#0", "#1", "#2", "#3"]);
    expect(slots[1]!.closest("li")).toBeTruthy();
    expect(slots[2]!.closest("td")).toBeTruthy();
    expect(root.textContent).not.toMatch(/[]/);
  });

  it("shows a slot found in a link's URL as its chip after the link text, with no link", () => {
    const text = "[text](https://x/[[a]])";
    const root = show(withSlots(text, ranges(text, ["[[a]]"])));
    expect(root.querySelector("a")).toBeNull();
    expect(root.textContent).toBe("text#0");
  });
});

describe("MarkdownView safety (AC-3)", () => {
  it("shows script, img onerror and javascript: links as text", () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    const root = show('<script>alert(1)</script>\n\nHi <img src=x onerror="alert(2)"> there [go](javascript:alert(3)) ![pic](https://x/y.png)');
    expect(root.querySelector("script")).toBeNull();
    expect(root.querySelector("img")).toBeNull();
    expect(root.textContent).toContain("<script>alert(1)</script>");
    expect(root.textContent).toContain('<img src=x onerror="alert(2)">');
    expect(root.textContent).toContain("go");
    expect(root.textContent).toContain("pic");
    expect([...root.querySelectorAll("a")].some((a) => a.getAttribute("href")?.startsWith("javascript:"))).toBe(false);
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it("treats relative and data: links as plain text", () => {
    const root = show("[a](/local) [b](data:text/html,hi)");
    expect(root.querySelector("a")).toBeNull();
    expect(root.textContent).toBe("a b");
  });
});
