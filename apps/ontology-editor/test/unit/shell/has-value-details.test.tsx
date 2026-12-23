// @vitest-environment jsdom
// Spec 0004 FR-8 / FR-10: the details panel lists an element's hasValue restrictions and shows the
// facts of a selected value edge.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { readDocument } from "../../../src/codec/index.ts";
import type { DiagramGraph } from "../../../src/model/index.ts";
import { DetailsPanel } from "../../../src/ui/shell/DetailsPanel.tsx";

const H = "http://example.org/hv#";
const ACME = "http://analytical.platform.acme.org#";
const HINT = "Not drawn. Add a level value to this restriction (e.g. :level 1) to draw it.";

function graphOf(path: string): DiagramGraph {
  const doc = readDocument(readFileSync(join(import.meta.dirname, path), "utf8"));
  if ("parseError" in doc) throw new Error("fixture does not parse");
  return doc.graph;
}

const fixture = graphOf("../../fixtures/has-value.owl.ttl");
const v3 = graphOf("../../fixtures/acme-v3.owl.ttl");
const show = (graph: DiagramGraph, key: string) =>
  render(<DetailsPanel graph={graph} selection={{ kind: "nodes", keys: [key] }} onSelect={() => undefined} />).container;
const texts = (root: Element, selector: string) => [...root.querySelectorAll(selector)].map((e) => e.textContent);

afterEach(cleanup);

describe("hasValue restrictions in the details panel (spec 0004)", () => {
  it("AC-12: v3 shows the hint; AC-1 fixture shows Level 1", () => {
    const unmarked = show(v3, `${ACME}PlatformResource`);
    expect(texts(unmarked, "section.value-restrictions h3")).toEqual(["hasValue restrictions"]);
    expect(texts(unmarked, ".value-restriction-text")).toEqual(["created in value LAB environment"]);
    expect(texts(unmarked, ".value-restriction-hint")).toEqual([HINT]);
    expect(unmarked.querySelector(".value-restriction-level")).toBeNull();
    cleanup();
    const marked = show(fixture, `${H}PlatformResource`);
    expect(texts(marked, ".value-restriction-text")).toEqual(["created in value LAB"]);
    expect(texts(marked, ".value-restriction-level")).toEqual(["Level 1 (core)"]);
    expect(marked.querySelector(".value-restriction-hint")).toBeNull();
  });

  it("an element without hasValue restrictions has no such section", () => {
    expect(show(fixture, `${H}Target`).querySelector("section.value-restrictions")).toBeNull();
  });

  it("AC-9: selected value edge shows property, value, restricted element, level", () => {
    const edge = fixture.edges.find((e) => e.kind === "value" && e.source === `${H}PlatformResource`)!;
    const { container } = render(<DetailsPanel graph={fixture} selection={{ kind: "edge", key: edge.key }} onSelect={() => undefined} />);
    expect(container.querySelector("h2")!.textContent).toBe("Edge: created in value");
    const facts = Object.fromEntries([...container.querySelectorAll("section.value-edge .fact")].map((f) => [f.querySelector("dt")!.textContent, f.querySelector("dd")!.textContent]));
    expect(facts).toEqual({ Property: "created in", Value: "LAB", "Restricted element": "PlatformResource", "Restriction level": "Level 1 (core)" });
    expect(container.querySelector(".iri")!.textContent).toBe(`${H}PlatformResource`);
  });

  it("a non-value edge shows no value-edge facts", () => {
    const edge = fixture.edges.find((e) => e.kind === "some")!;
    const { container } = render(<DetailsPanel graph={fixture} selection={{ kind: "edge", key: edge.key }} onSelect={() => undefined} />);
    expect(container.querySelector("section.value-edge")).toBeNull();
  });
});
