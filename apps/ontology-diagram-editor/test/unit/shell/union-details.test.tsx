// @vitest-environment jsdom
// Spec 0016: an arrow drawn from a union behaves like any property arrow in the details and the source
// (FR-3), and the heading of the not-drawn list states the rule for unions (FR-6).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { DetailsPanel, highlightedRanges } from "../../../src/ui/shell/DetailsPanel.tsx";
import { readText } from "../reader/helpers.ts";

const X = "http://x#";
const TEXT = `@prefix : <${X}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:A a owl:Class . :B a owl:Class . :C a owl:Class .
:p a owl:ObjectProperty ; rdfs:label "p label" ;
    rdfs:domain :A ;
    rdfs:range [ a owl:Class ; owl:unionOf ( :B :C ) ] .
:n a owl:ObjectProperty ; rdfs:label "n label" ; rdfs:domain :A ; rdfs:range :B .
`;

afterEach(cleanup);

describe("union arrows in the details panel (spec 0016)", () => {
  it("AC-3: each arrow has the normal kind and label; selecting it shows the property and highlights its source", () => {
    const graph = readText(TEXT);
    const normal = graph.edges.find((e) => e.predicate === `${X}n`)!;
    const arrows = graph.edges.filter((e) => e.predicate === `${X}p`);
    expect(arrows.map((e) => e.target).sort()).toEqual([`${X}B`, `${X}C`]);
    for (const arrow of arrows) {
      expect(arrow).toMatchObject({ kind: normal.kind, label: "p label" });
      expect(Object.keys(arrow).sort()).toEqual(Object.keys(normal).sort());
      const selection = { kind: "edge", key: arrow.key } as const;
      const { container } = render(<DetailsPanel graph={graph} selection={selection} onSelect={() => undefined} />);
      expect(container.querySelector("h2")!.textContent).toBe("Edge: p label");
      expect(container.querySelector(".iri")!.textContent).toBe(`${X}p`);
      const ranges = highlightedRanges(graph, selection);
      expect(ranges).toHaveLength(1);
      expect(ranges).toEqual(graph.ranges.get(`${X}p`));
      cleanup();
    }
  });

  it("AC-6: heading of the not-drawn list", () => {
    const graph = readText(readFileSync(join(import.meta.dirname, "../../fixtures/union.owl.ttl"), "utf8"));
    const { container } = render(<DetailsPanel graph={graph} selection={undefined} onSelect={() => undefined} />);
    const list = container.querySelector(".undrawn-property")!.closest("section")!;
    expect(list.querySelector("h3")!.textContent).toBe(
      "Object properties not drawn (a property needs a domain and a range that are named classes or unions of named classes)",
    );
    expect([...list.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["creates"]);
  });
});
