// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SourceView } from "../../../src/ui/source/index.ts";
import { readOntology } from "../../../src/reader/index.ts";

// jsdom replaces URL, so the fixture is found through the test folder path.
const text = readFileSync(join(import.meta.dirname, "../../fixtures/acme-v2.owl.ttl"), "utf8");
const read = readOntology(text);
if (!read.ok) throw new Error("fixture must parse");
const graph = read.graph;
const NS = "http://analytical.platform.acme.org#";
const lines = text.split("\n");
const lineOf = (prefix: string) => lines.findIndex((l) => l.startsWith(prefix)) + 1;

afterEach(cleanup);

describe("SourceView (FR-3, FR-20)", () => {
  it("shows the exact text with line numbers", () => {
    const { container } = render(<SourceView text={text} lines={graph.highlight} highlighted={[]} />);
    const rows = [...container.querySelectorAll("[data-line]")];
    expect(rows).toHaveLength(lines.length);
    expect(rows.map((r) => r.querySelector(".code")!.textContent).join("\n")).toBe(text);
    expect(rows.slice(0, 3).map((r) => r.querySelector(".ln")!.textContent)).toEqual(["1", "2", "3"]);
  });

  it("is not editable", () => {
    const { container } = render(<SourceView text={text} lines={graph.highlight} highlighted={[]} />);
    expect(container.querySelector("[contenteditable]")).toBeNull();
    expect(container.querySelector("input, textarea")).toBeNull();
  });

  it("highlights tokens with classes", () => {
    const { container } = render(<SourceView text={text} lines={graph.highlight} highlighted={[]} />);
    expect(container.querySelector('[data-line="1"] .tok-keyword')?.textContent).toBe("@prefix");
    expect(container.querySelector(".tok-comment")).not.toBeNull();
  });

  it("works without highlight spans (file that does not parse)", () => {
    const { container } = render(<SourceView text={"a\nb"} highlighted={[]} />);
    expect([...container.querySelectorAll(".code")].map((c) => c.textContent)).toEqual(["a", "b"]);
  });

  it("highlights the given ranges and scrolls the first into view", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const range = graph.ranges.get(`${NS}PlatformService`)!;
    const { container } = render(<SourceView text={text} lines={graph.highlight} highlighted={range} />);
    const marked = [...container.querySelectorAll(".hl")].map((r) => Number(r.getAttribute("data-line")));
    expect(marked[0]).toBe(range[0]!.startLine);
    expect(marked).toHaveLength(range[0]!.endLine - range[0]!.startLine + 1);
    expect(scroll).toHaveBeenCalled();
    expect(scroll.mock.contexts[0]).toBe(container.querySelector(`[data-line="${range[0]!.startLine}"]`));
  });

  it("line click → element key", () => {
    const onSelect = vi.fn();
    const { container } = render(<SourceView text={text} lines={graph.highlight} highlighted={[]} lineIndex={graph.lineIndex} onSelect={onSelect} />);
    fireEvent.click(container.querySelector(`[data-line="${lineOf(":Dashboard a owl:Class ;")}"]`)!);
    expect(onSelect).toHaveBeenCalledWith(`${NS}Dashboard`);
    fireEvent.click(container.querySelector('[data-line="1"]')!);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
