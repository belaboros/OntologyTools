import { describe, expect, it } from "vitest";
import { reasonFixture, renderClashes } from "../../support/reasoning.ts";

describe("inconsistencies (FR-18, AC-17 reasoner part)", () => {
  it("records an individual typed with two disjoint classes as a clash with its premises", () => {
    const { ontology, reasoning } = reasonFixture("inconsistent.ttl");
    expect(renderClashes(ontology, reasoning)).toEqual([
      { rule: "cax-dw", premises: [":Cat owl:disjointWith :Dog", ":Tom a :Cat", ":Tom a :Dog"] },
    ]);
  });

  it("finds no clash in the ACME ontology", () => {
    const { reasoning } = reasonFixture("acme-v2.owl.ttl");
    expect(reasoning.clashes).toEqual([]);
  });
});
