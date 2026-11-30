// @vitest-environment jsdom
// Spec 0002 FR-17 (AC-17): several selected shapes are all highlighted in the source and listed in
// the details panel; clicking an entry shows that element's details and keeps the selection.
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readDocument } from "../../../src/codec/index.ts";
import type { Selection } from "../../../src/session/index.ts";
import { DetailsPanel, highlightedRanges } from "../../../src/ui/shell/DetailsPanel.tsx";
import { NS, acme } from "./support.tsx";

const doc = readDocument(acme);
if ("parseError" in doc) throw new Error("fixture does not parse");
const graph = doc.graph;
const both: Selection = { kind: "nodes", keys: [`${NS}PlatformService`, `${NS}Dashboard`] };

afterEach(cleanup);

describe("multi-selection (FR-17)", () => {
  it("two selected: both ranges highlighted, both listed, click shows details", () => {
    const ranges = highlightedRanges(graph, both);
    expect(ranges).toEqual([...graph.ranges.get(`${NS}PlatformService`)!, ...graph.ranges.get(`${NS}Dashboard`)!]);
    const onSelect = vi.fn();
    const { container } = render(<DetailsPanel graph={graph} selection={both} onSelect={onSelect} />);
    const entries = [...container.querySelectorAll(".selection-list li")];
    expect(entries.map((li) => li.textContent)).toEqual(["PlatformService", "Dashboard"]);
    expect(container.querySelector(".iri")).toBeNull();
    fireEvent.click(entries[1]!);
    expect(container.querySelector(".iri")!.textContent).toBe(`${NS}Dashboard`);
    expect(container.textContent).toContain("A visual report of data, built on the platform.");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("one selected shape, an edge and an element highlight as before", () => {
    expect(highlightedRanges(graph, { kind: "nodes", keys: [`${NS}Dashboard`] })).toEqual(graph.ranges.get(`${NS}Dashboard`));
    expect(highlightedRanges(graph, undefined)).toEqual([]);
    expect(highlightedRanges(graph, { kind: "ontology" })).toEqual([]);
  });
});
