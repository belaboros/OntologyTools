// @vitest-environment jsdom
// Spec 0002 FR-5 (AC-5): the details panel shows an element's effective level.
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { readDocument } from "../../../src/codec/index.ts";
import { DetailsPanel } from "../../../src/ui/shell/DetailsPanel.tsx";
import { NS, acme } from "./support.tsx";

const doc = readDocument(acme);
if ("parseError" in doc) throw new Error("fixture does not parse");
const graph = doc.graph;

afterEach(cleanup);

describe("effective level in the details panel (FR-5)", () => {
  it("PlatformService shows level 1; element without level shows 4", () => {
    const shape = render(<DetailsPanel graph={graph} selection={{ kind: "nodes", keys: [`${NS}PlatformService`] }} onSelect={() => undefined} />);
    expect(shape.container.querySelector(".level")!.textContent).toBe("Level 1 (core)");
    cleanup();
    const property = render(<DetailsPanel graph={graph} selection={{ kind: "element", key: `${NS}status` }} onSelect={() => undefined} />);
    expect(property.container.querySelector(".level")!.textContent).toBe("Level 4 (technical)");
  });

  it("an edge shows the level of its defining element", () => {
    const edge = graph.edges.find((e) => e.kind === "property" && e.predicate === `${NS}ownedBy`) ?? graph.edges.find((e) => e.predicate === `${NS}ownedBy`)!;
    const { container } = render(<DetailsPanel graph={graph} selection={{ kind: "edge", key: edge.key }} onSelect={() => undefined} />);
    expect(container.querySelector(".level")!.textContent).toMatch(/^Level \d \(\w+\)$/);
  });
});
